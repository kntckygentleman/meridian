// Pillar 1 (Whole-Person Multisystem Integration) & Pillar 2 (Romantic / Platonic / Professional Cross-Reference Engine).
// Works seamlessly across full 4-system profiles, Personality-Only profiles (birthSkipped), Astrology-Only, and partial sets.
// All reading prose compiles cleanly under src/voice-guard.js (mode: "reading").

import { normalizeDeg } from "./ephemeris.js";
import { ordinalHouse } from "./houses.js";
import { ASPECT_META } from "./patterns.js";
import {
  ENNEAGRAM_CORES,
  FUNCTION_META,
  INSTINCT_DRIVE_META,
  INSTINCT_STACKS,
  MBTI_TYPES,
  RELATIONSHIP_CONTEXTS,
  WING_HINTS,
  buildCoupleCognitiveBridge
} from "./typology.js";

const PLAIN_FN_PHRASE = {
  Ni: "following a long-range pattern until one clear trajectory clicks into place",
  Ne: "generating open possibilities and spotting surprising connections between separate ideas",
  Ti: "stripping questions down to first principles to test what holds up logically",
  Te: "turning plans into measurable steps, clear ownership, and finished results",
  Fi: "measuring decisions quietly against personal conscience and sincere conviction",
  Fe: "reading group tone and shaping words so everyone at the table feels understood",
  Si: "trusting tested precedent, concrete details, and steady day-to-day craft",
  Se: "reading immediate physical timing and responding directly to live reality"
};

const PLAIN_ELEMENT_STYLE = {
  Fire: "candid momentum and creative initiative",
  Earth: "practical reliability and steady craft",
  Air: "curious conversation and fresh perspective",
  Water: "emotional memory and unspoken loyalty"
};

const PLAIN_INSTINCT_PHRASE = {
  sp: "home base, sleep, health, finances, and material steadiness",
  sx: "magnetic intensity, selective chemistry, and all-in creative focus",
  so: "shared belonging, group morale, and staying tuned in to your circle"
};

const STRESS_ROLE_WORD = {
  Ni: "tunnel vision under exhaustion",
  Ne: "scattered contingency worry",
  Ti: "over-critical analysis under strain",
  Te: "blunt control when overloaded",
  Fi: "private emotional withdrawal",
  Fe: "over-absorbing everyone else's mood",
  Si: "rigid routine and detail anxiety",
  Se: "impulsive sensory overload"
};

const STRESS_DEESCALATION = {
  Ni: "Step back from predicting worst-case outcomes, ask a grounded ally for plain facts, and focus only on the next physical step.",
  Ne: "Stop opening extra branches for a moment, pick one small tangible task, and finish it before sketching the next idea.",
  Ti: "Step away from solo nitpicking, talk in plain terms with someone you trust, and remember that partial progress still counts.",
  Te: "Slow the pace for ten minutes, ask what context others are seeing, and let people finish before fixing the workflow.",
  Fi: "Name one honest boundary aloud before retreating silently so the people around you are not guessing what happened.",
  Fe: "Pause before managing anyone else's feelings, check what you need first, and take ten quiet minutes alone.",
  Si: "Zoom out from minor slipups, drop non-essential errands today, and rest before troubleshooting small details.",
  Se: "Take a slow breath away from screens and loud rooms, postpone big purchases, and sleep on any sudden impulse."
};

const ENN_ROLE_WORD = {
  1: "integrity and getting standards right",
  2: "warmth and being needed by others",
  3: "competence, drive, and measurable results",
  4: "authenticity and honest emotional depth",
  5: "autonomy, competence, and mental clarity",
  6: "trust, foresight, and clear footing",
  7: "fresh options, freedom, and momentum",
  8: "strength, protection, and clean directness",
  9: "calm, harmony, and steady belonging"
};

const INST_ROLE_WORD = {
  "sp/sx": "personal stability and intense selective focus",
  "sp/so": "material steadiness and reliable group roots",
  "sx/sp": "all-in chemistry grounded by practical comfort",
  "sx/so": "magnetic focus paired with social energy",
  "so/sp": "group belonging backed by steady practicality",
  "so/sx": "community reading and high-voltage chemistry"
};

function lcFirst(s) {
  const str = String(s || "").trim();
  if (!str) return "";
  return str.charAt(0).toLowerCase() + str.slice(1);
}

function normalizeContext(raw) {
  if (raw === "platonic" || raw === "professional" || raw === "romantic") return raw;
  return "romantic";
}

function getStackOrder(instCode) {
  if (!instCode || !INSTINCT_STACKS[instCode]) return null;
  const [dom, aux] = instCode.split("/");
  const all = ["sp", "sx", "so"];
  const blind = all.find(x => x !== dom && x !== aux) || "so";
  return { dom, aux, blind };
}

function getDominantChartElement(profile) {
  if (!profile || profile.isTypologyOnly || !profile.items) return "";
  const counts = { Fire: 0, Earth: 0, Air: 0, Water: 0 };
  for (const id of ["sun", "moon", "mercury", "venus", "mars", "asc"]) {
    const it = profile.items[id];
    if (it && counts[it.element] !== undefined) counts[it.element]++;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
}

function getAspectFlavorPlain(lonA, lonB) {
  let diff = Math.abs(normalizeDeg(lonA) - normalizeDeg(lonB));
  if (diff > 180) diff = 360 - diff;
  const checks = [
    { name: "Conjunction", angle: 0, max: 6.0, mode: "blend", plain: "work right alongside each other as one combined impulse" },
    { name: "Sextile", angle: 60, max: 5.0, mode: "support", plain: "open practical conversation and easy teamwork" },
    { name: "Square", angle: 90, max: 5.5, mode: "friction", plain: "create constructive tension that forces clear choices" },
    { name: "Trine", angle: 120, max: 5.5, mode: "support", plain: "back each other up naturally with minimal friction" },
    { name: "Quincunx", angle: 150, max: 3.0, mode: "adjust", plain: "ask for deliberate pacing because their natural tempos differ" },
    { name: "Opposition", angle: 180, max: 6.0, mode: "balance", plain: "pull from opposite angles that sharpen mutual balance" }
  ];
  let best = null;
  for (const c of checks) {
    const delta = Math.abs(diff - c.angle);
    if (delta <= c.max && (!best || delta < best.delta)) {
      best = { ...c, delta };
    }
  }
  return best;
}

// ============================================================================
// Normalized Active Traits List (Cross-System Addressable Index)
// ============================================================================

export function listProfileActiveTraits(profile) {
  if (!profile) return [];
  const list = [];
  const hasSky = !profile.isTypologyOnly && Boolean(profile.items?.sun);
  const isMagi = profile.effectiveHouseSystem === "magi";

  if (hasSky) {
    const skyKeys = ["sun", "moon"];
    if (!isMagi && !profile.timeUnknown && profile.items.asc) skyKeys.push("asc");
    if (isMagi && profile.helioItems?.earth) skyKeys.push("earth");
    skyKeys.push("mercury", "venus", "mars", "saturn", "chiron");

    for (const k of skyKeys) {
      const it = k === "earth" ? profile.helioItems?.earth : profile.items[k];
      if (!it) continue;
      const arenaNote = !isMagi && it.house ? `, working through the ${ordinalHouse(it.house).toLowerCase()} area of life` : "";
      const roleWord = k === "asc" ? "first impression" : it.shortRole.toLowerCase();
      list.push({
        key: `sky:${k}`,
        group: "Birth Sky",
        shortPill: `${it.name} in ${it.signName}`,
        title: `${it.glyph} ${it.name} in ${it.signName}`,
        lon: it.lon,
        element: it.element,
        roleWord,
        plainSummary: `${it.signName} ${it.name} guides ${roleWord} with ${PLAIN_ELEMENT_STYLE[it.element] || "direct energy"}${arenaNote}.`
      });
    }
  }

  if (profile.mbti && MBTI_TYPES[profile.mbti]) {
    const m = MBTI_TYPES[profile.mbti];
    const [lead, aux, _tert, stress] = m.stack;
    list.push({
      key: "mbti:lead",
      group: "Myers-Briggs Mind",
      shortPill: `${m.code} Lead Habit`,
      title: `${m.code} First Habit: ${FUNCTION_META[lead].shortTag}`,
      fnCode: lead,
      mbtiCode: m.code,
      roleWord: FUNCTION_META[lead].shortTag.toLowerCase(),
      plainSummary: `First mental gear centers on ${PLAIN_FN_PHRASE[lead]}.`
    });
    list.push({
      key: "mbti:aux",
      group: "Myers-Briggs Mind",
      shortPill: `${m.code} Second Habit`,
      title: `${m.code} Co-Pilot: ${FUNCTION_META[aux].shortTag}`,
      fnCode: aux,
      mbtiCode: m.code,
      roleWord: FUNCTION_META[aux].shortTag.toLowerCase(),
      plainSummary: `Backing up your first hunch, decision quality relies on ${PLAIN_FN_PHRASE[aux]}.`
    });
    list.push({
      key: "mbti:stress",
      group: "Myers-Briggs Mind",
      shortPill: `${m.code} Pressure Tell`,
      title: `${m.code} Pressure Blind Spot`,
      fnCode: stress,
      mbtiCode: m.code,
      isStress: true,
      roleWord: STRESS_ROLE_WORD[stress] || FUNCTION_META[stress].shortTag.toLowerCase(),
      plainSummary: FUNCTION_META[stress].underStress
    });
  }

  if (profile.ennCore && ENNEAGRAM_CORES[profile.ennCore]) {
    const c = ENNEAGRAM_CORES[profile.ennCore];
    const wTag = profile.ennWing || `Type ${c.num}`;
    const wingTxt = profile.ennWing && WING_HINTS[profile.ennWing] ? ` (${lcFirst(WING_HINTS[profile.ennWing])})` : "";
    list.push({
      key: "enn:core",
      group: "Enneagram Drive",
      shortPill: `Enneagram ${wTag}`,
      title: `Enneagram ${wTag}: ${c.center} Center`,
      ennCore: c.num,
      ennCenter: c.center,
      roleWord: ENN_ROLE_WORD[c.num] || lcFirst(c.coreDrive).replace(/\.$/, ""),
      plainSummary: `Enneagram ${wTag}${wingTxt} protects ${lcFirst(c.coreDrive)}`
    });
  }

  if (profile.instinct && INSTINCT_STACKS[profile.instinct]) {
    const stackOrder = getStackOrder(profile.instinct);
    const st = INSTINCT_STACKS[profile.instinct];
    list.push({
      key: "inst:stack",
      group: "Everyday Priorities",
      shortPill: `${INSTINCT_DRIVE_META[stackOrder.dom].shortName} / ${INSTINCT_DRIVE_META[stackOrder.aux].shortName} Stack`,
      title: st.label,
      instCode: st.code,
      stackOrder,
      roleWord: INST_ROLE_WORD[st.code] || `${INSTINCT_DRIVE_META[stackOrder.dom].shortName.toLowerCase()} and ${INSTINCT_DRIVE_META[stackOrder.aux].shortName.toLowerCase()} priorities`,
      plainSummary: `Day-to-day focus puts ${PLAIN_INSTINCT_PHRASE[stackOrder.dom]} ahead of ${PLAIN_INSTINCT_PHRASE[stackOrder.aux]}.`
    });
  }

  return list;
}

function pickTrait(profile, preferredKeys = []) {
  const traits = listProfileActiveTraits(profile);
  for (const k of preferredKeys) {
    const found = traits.find(t => t.key === k);
    if (found) return found;
  }
  return traits[0] || null;
}

// ============================================================================
// Pillar 1: Whole-Person Multisystem Integration + Self Cross-Reference
// ============================================================================

export function buildSoloMultisystemSynthesis(profile) {
  const hasSky = !profile.isTypologyOnly && Boolean(profile.items?.sun);
  const mbtiObj = profile.mbti ? MBTI_TYPES[profile.mbti] : null;
  const ennObj = profile.ennCore ? ENNEAGRAM_CORES[profile.ennCore] : null;
  const wingHint = profile.ennWing && WING_HINTS[profile.ennWing] ? WING_HINTS[profile.ennWing] : "";
  const instObj = profile.instinct ? INSTINCT_STACKS[profile.instinct] : null;
  const stackOrder = getStackOrder(profile.instinct);

  const activePillars = [];
  const skippedPillars = [];

  if (hasSky) {
    const isMagi = profile.effectiveHouseSystem === "magi";
    const thirdBit = isMagi && profile.helioItems?.earth
      ? `${profile.helioItems.earth.signName} Earth`
      : profile.timeUnknown
        ? "Solar chart"
        : `${profile.items.asc.signName} Rising`;
    activePillars.push({
      id: "birth",
      label: "Birth Sky",
      value: `${profile.items.sun.signName} Sun, ${profile.items.moon.signName} Moon, ${thirdBit}`,
      meaning: "Measures instinctive temperament, emotional recharge, and life timing."
    });
  } else {
    skippedPillars.push({ id: "birth", label: "Birth Sky", inviteHint: "Add birth date for natal sky context" });
  }

  if (mbtiObj) {
    activePillars.push({
      id: "mbti",
      label: "Myers-Briggs",
      value: `${mbtiObj.code} (${mbtiObj.title})`,
      meaning: "Maps how your mind spots clues first and tests decisions."
    });
  } else {
    skippedPillars.push({ id: "mbti", label: "Myers-Briggs", inviteHint: "Find or pick your thinking style" });
  }

  if (ennObj) {
    activePillars.push({
      id: "enneagram",
      label: "Enneagram",
      value: profile.ennWing ? `${profile.ennWing} (${ennObj.center} Center)` : `${ennObj.name}`,
      meaning: "Points to what you guard under stress and how you settle at your best."
    });
  } else {
    skippedPillars.push({ id: "enneagram", label: "Enneagram", inviteHint: "Find or pick your core motivation" });
  }

  if (instObj && stackOrder) {
    activePillars.push({
      id: "instinct",
      label: "Everyday Priorities",
      value: `${instObj.code} (${INSTINCT_DRIVE_META[stackOrder.dom].shortName} first)`,
      meaning: "Ranks home base, magnetic intensity and edge, and social radar in real life."
    });
  } else {
    skippedPillars.push({ id: "instinct", label: "Everyday Priorities", inviteHint: "Find or pick what grabs daily focus" });
  }

  // Cohesive Whole-Picture Paragraphs (100% plain English, zero codes)
  const wholePictureParagraphs = buildWholePictureParagraphs(profile, { hasSky, mbtiObj, ennObj, wingHint, stackOrder });
  const braidCards = buildSelfBraidCards(profile, { hasSky, mbtiObj, ennObj, wingHint, stackOrder });

  const traits = listProfileActiveTraits(profile);
  let keyA = traits[0]?.key || "";
  let keyB = traits.find(t => t.group !== traits[0]?.group)?.key || traits[1]?.key || traits[0]?.key || "";
  if (hasSky && mbtiObj) {
    keyA = "sky:sun";
    keyB = "mbti:lead";
  } else if (mbtiObj && ennObj) {
    keyA = "mbti:lead";
    keyB = "enn:core";
  }

  return {
    activePillars,
    skippedPillars,
    wholePictureParagraphs,
    braidCards,
    defaultSelfPair: { keyA, keyB }
  };
}

function buildWholePictureParagraphs(profile, { hasSky, mbtiObj, ennObj, wingHint, stackOrder }) {
  const paras = [];
  const leadCode = mbtiObj?.stack?.[0];
  const auxCode = mbtiObj?.stack?.[1];

  if (hasSky) {
    const sun = profile.items.sun;
    const moon = profile.items.moon;
    const asc = profile.items.asc;
    const isMagi = profile.effectiveHouseSystem === "magi";
    if (isMagi) {
      const earth = profile.helioItems?.earth;
      const topC = profile.magi?.chironLinks?.[0];
      const chironBit = topC ? ` Close alignment between Chiron and ${topC.partnerName} pairs practical judgment with steady warmth.` : "";
      paras.push(
        `Daylight direction centers on a ${sun.signName} Sun while off-duty recovery follows a ${moon.signName} Moon, balanced from the Sun's vantage by ${earth?.signName || "opposing"} Earth.${chironBit}`
      );
    } else if (profile.timeUnknown) {
      paras.push(
        `Led by a ${sun.signName} Sun and a ${moon.signName} Moon, your public momentum leans toward ${PLAIN_ELEMENT_STYLE[sun.element]} while private downtime leans toward ${PLAIN_ELEMENT_STYLE[moon.element]}.`
      );
    } else if (asc) {
      paras.push(
        `People first meet ${asc.signName} Rising at the door, carrying ${PLAIN_ELEMENT_STYLE[asc.element]}, steered underneath by a ${sun.signName} Sun and a ${moon.signName} Moon.`
      );
    }
  } else if (mbtiObj) {
    paras.push(
      `Your ${mbtiObj.title} habits start by ${PLAIN_FN_PHRASE[leadCode]}, then weigh choices by ${PLAIN_FN_PHRASE[auxCode]}.`
    );
  } else if (ennObj) {
    const wingBit = wingHint ? ` with a flavor of ${lcFirst(wingHint)}` : "";
    paras.push(
      `Your baseline decisions center on ${lcFirst(ennObj.coreDrive).replace(/\.$/, "")}${wingBit}, rooted in the ${ennObj.center.toLowerCase()} center of intelligence.`
    );
  } else if (stackOrder) {
    paras.push(
      `Day to day, your attention gravitates toward ${PLAIN_INSTINCT_PHRASE[stackOrder.dom]} first, supported by ${PLAIN_INSTINCT_PHRASE[stackOrder.aux]}.`
    );
  }

  // Second paragraph: weave typology layers together (and into Sky if present)
  if (mbtiObj && ennObj) {
    const wingBit = wingHint ? ` (${lcFirst(wingHint)})` : "";
    const instBit = stackOrder
      ? ` Practically, your everyday energy puts ${PLAIN_INSTINCT_PHRASE[stackOrder.dom]} first ahead of ${PLAIN_INSTINCT_PHRASE[stackOrder.aux]}.`
      : "";
    if (hasSky) {
      paras.push(
        `How those placements think and choose comes clearly through your ${mbtiObj.title} habits: ${PLAIN_FN_PHRASE[leadCode]}, paired with ${PLAIN_FN_PHRASE[auxCode]}. Underneath sits Enneagram Type ${ennObj.num}${wingBit}, aiming for ${lcFirst(ennObj.coreDrive).replace(/\.$/, "")}.${instBit}`
      );
    } else {
      paras.push(
        `Together, ${mbtiObj.title} thinking and Enneagram Type ${ennObj.num}${wingBit} shape both tool and motive: your mind handles problems by ${PLAIN_FN_PHRASE[leadCode]}, while your gut motive stays focused on ${lcFirst(ennObj.coreDrive).replace(/\.$/, "")}.${instBit}`
      );
    }
  } else if (mbtiObj && hasSky) {
    const merc = profile.items.mercury;
    const instBit = stackOrder
      ? ` Everyday habits also prioritize ${PLAIN_INSTINCT_PHRASE[stackOrder.dom]} before ${PLAIN_INSTINCT_PHRASE[stackOrder.aux]}.`
      : "";
    paras.push(
      `Mentally, ${mbtiObj.title} habits pair ${PLAIN_FN_PHRASE[leadCode]} with ${PLAIN_FN_PHRASE[auxCode]}, giving ${merc.signName} Mercury a clear everyday outlet.${instBit}`
    );
  } else if (ennObj && hasSky) {
    const mars = profile.items.mars;
    const sat = profile.items.saturn;
    const wingBit = wingHint ? ` (${lcFirst(wingHint)})` : "";
    const instBit = stackOrder
      ? ` On ordinary weeks, priority goes first to ${PLAIN_INSTINCT_PHRASE[stackOrder.dom]}.`
      : "";
    paras.push(
      `Under the surface, Enneagram Type ${ennObj.num}${wingBit} drives what feels worth defending: ${lcFirst(ennObj.coreDrive).replace(/\.$/, "")}. That motivation shows up concretely alongside ${mars.signName} Mars and ${sat.signName} Saturn.${instBit}`
    );
  } else if (ennObj && stackOrder) {
    paras.push(
      `Putting that drive into action, your daily attention reaches first for ${PLAIN_INSTINCT_PHRASE[stackOrder.dom]} and leans second on ${PLAIN_INSTINCT_PHRASE[stackOrder.aux]}, while ${lcFirst(INSTINCT_DRIVE_META[stackOrder.blind].blindTell)}`
    );
  } else if (mbtiObj && stackOrder) {
    paras.push(
      `Putting that thinking style to work day to day, attention leans first toward ${PLAIN_INSTINCT_PHRASE[stackOrder.dom]} and backs it up with ${PLAIN_INSTINCT_PHRASE[stackOrder.aux]}.`
    );
  } else if (hasSky && stackOrder) {
    paras.push(
      `On the ground day to day, ${profile.items.venus.signName} Venus and ${profile.items.moon.signName} Moon team up with your instinct to protect ${PLAIN_INSTINCT_PHRASE[stackOrder.dom]} before ${PLAIN_INSTINCT_PHRASE[stackOrder.aux]}.`
    );
  } else if (hasSky) {
    paras.push(
      `Looking at longer arcs, ${profile.items.jupiter.signName} Jupiter widens what feels worthwhile through ${PLAIN_ELEMENT_STYLE[profile.items.jupiter.element]} while ${profile.items.saturn.signName} Saturn sets durable standards.`
    );
  }

  // Third paragraph: practical balance / pressure-to-growth synthesis when >=2 layers active
  const activeCount = [hasSky, Boolean(mbtiObj), Boolean(ennObj), Boolean(stackOrder)].filter(Boolean).length;
  if (activeCount >= 2) {
    if (mbtiObj && ennObj) {
      paras.push(
        `When stretched thin, watch how the two sides interact: ${lcFirst(FUNCTION_META[mbtiObj.stack[3]].underStress)} ${ennObj.growthShift}`
      );
    } else if (hasSky && profile.items.saturn) {
      paras.push(
        `Across busy seasons, keeping promises aligned with ${profile.items.saturn.signName} Saturn turns natural instinct into work that holds up long-term.`
      );
    }
  }

  return paras.slice(0, 3);
}

function buildSelfBraidCards(profile, { hasSky, mbtiObj, ennObj, wingHint, stackOrder }) {
  const cards = [];
  const domEl = getDominantChartElement(profile);

  // Card 1: Sky + MBTI interaction (Reinforce or Contrast)
  if (hasSky && mbtiObj) {
    const merc = profile.items.mercury;
    const sun = profile.items.sun;
    const leadCode = mbtiObj.stack[0];
    const intuitiveLead = leadCode === "Ni" || leadCode === "Ne";
    const thinkingJudge = mbtiObj.stack[0] === "Ti" || mbtiObj.stack[0] === "Te" || mbtiObj.stack[1] === "Ti" || mbtiObj.stack[1] === "Te";

    const earthOrWaterSky = domEl === "Earth" || domEl === "Water" || merc.element === "Earth" || merc.element === "Water";
    if (intuitiveLead && earthOrWaterSky) {
      cards.push({
        id: "braid-sky-mbti",
        kind: "contrast",
        badge: "Signature Nuance",
        title: `${merc.signName} Mercury Grounds ${mbtiObj.title} Ideas`,
        systemPills: [`${sun.signName} Sun`, `${merc.signName} Mercury`, mbtiObj.code],
        body: `Your ${mbtiObj.title} habits stay busy with patterns and concepts, while ${merc.signName} Mercury brings ${PLAIN_ELEMENT_STYLE[merc.element]} to the table. Abstract hunches do not stay floating in theory here; you test whether they actually hold up in real life.`
      });
    } else {
      cards.push({
        id: "braid-sky-mbti",
        kind: "reinforce",
        badge: "Shared Pull",
        title: `${sun.signName} Sun & ${mbtiObj.code} Pull Together`,
        systemPills: [`${sun.signName} Sun`, `${merc.signName} Mercury`, mbtiObj.code],
        body: `Both your ${sun.signName} Sun and your ${mbtiObj.title} thinking point toward ${thinkingJudge ? "direct analysis and crisp standards" : "human insight and personal conviction"}. Friends notice quickly how your everyday reasoning matches your core goals.`
      });
    }
  }

  // Card 2: MBTI + Enneagram (Tool meets Motive)
  if (mbtiObj && ennObj) {
    const leadCode = mbtiObj.stack[0];
    const sameTrack =
      (ennObj.center === "Head" && (leadCode === "Ti" || leadCode === "Ne" || leadCode === "Ni")) ||
      (ennObj.center === "Gut" && (leadCode === "Te" || leadCode === "Se" || leadCode === "Si")) ||
      (ennObj.center === "Heart" && (leadCode === "Fe" || leadCode === "Fi"));

    const wingNote = wingHint ? ` Your wing flavor adds ${lcFirst(wingHint)}.` : "";
    cards.push({
      id: "braid-mbti-enn",
      kind: sameTrack ? "reinforce" : "contrast",
      badge: sameTrack ? "Shared Pull" : "Signature Nuance",
      title: `${mbtiObj.code} Mind Serving Type ${ennObj.num} Drive`,
      systemPills: [mbtiObj.code, profile.ennWing || `Type ${ennObj.num}`],
      body: sameTrack
        ? `Your mind and core motive pull in the same direction: ${PLAIN_FN_PHRASE[leadCode]} serves Type ${ennObj.num}'s focus on ${lcFirst(ennObj.coreDrive).replace(/\.$/, "")}.${wingNote}`
        : `Think of ${mbtiObj.title} as your toolkit and Type ${ennObj.num} as your steering priority. Even while your mind prefers ${PLAIN_FN_PHRASE[leadCode]}, your deeper motivation refuses to compromise on ${lcFirst(ennObj.coreDrive).replace(/\.$/, "")}.${wingNote}`
    });
  }

  // Card 3: Sky + Enneagram / Instincts
  if (hasSky && (ennObj || stackOrder)) {
    const moon = profile.items.moon;
    const venus = profile.items.venus;
    if (ennObj && stackOrder) {
      cards.push({
        id: "braid-moon-enn-inst",
        kind: "reinforce",
        badge: "Home & Recharge",
        title: `${moon.signName} Moon Meets ${INSTINCT_DRIVE_META[stackOrder.dom].shortName}`,
        systemPills: [`${moon.signName} Moon`, `Type ${ennObj.num}`, profile.instinct],
        body: `Off the clock, your ${moon.signName} Moon seeks ${PLAIN_ELEMENT_STYLE[moon.element]} while your top everyday priority guards ${PLAIN_INSTINCT_PHRASE[stackOrder.dom]}. Giving both real room prevents your Type ${ennObj.num} pressure reflex from kicking in.`
      });
    } else if (ennObj) {
      const mars = profile.items.mars;
      cards.push({
        id: "braid-mars-enn",
        kind: "reinforce",
        badge: "Action & Motive",
        title: `${mars.signName} Mars & Type ${ennObj.num} Grit`,
        systemPills: [`${mars.signName} Mars`, profile.ennWing || `Type ${ennObj.num}`],
        body: `${mars.signName} Mars channels everyday initiative through ${PLAIN_ELEMENT_STYLE[mars.element]}, giving concrete traction to what Type ${ennObj.num} protects most: ${lcFirst(ennObj.coreDrive).replace(/\.$/, "")}.`
      });
    } else if (stackOrder) {
      cards.push({
        id: "braid-venus-inst",
        kind: "reinforce",
        badge: "Daily Priorities",
        title: `${venus.signName} Venus & ${INSTINCT_DRIVE_META[stackOrder.dom].shortName}`,
        systemPills: [`${venus.signName} Venus`, profile.instinct],
        body: `Where your daily priorities put ${PLAIN_INSTINCT_PHRASE[stackOrder.dom]} first, ${venus.signName} Venus brings ${PLAIN_ELEMENT_STYLE[venus.element]} to what you build and appreciate.`
      });
    }
  }

  // Card 4: Enneagram + Instincts (how your blind spot shows up)
  if (ennObj && stackOrder) {
    cards.push({
      id: "braid-enn-inst",
      kind: "contrast",
      badge: "Everyday Focus",
      title: `Type ${ennObj.num} Through a ${INSTINCT_DRIVE_META[stackOrder.dom].shortName} Lens`,
      systemPills: [profile.ennWing || `Type ${ennObj.num}`, profile.instinct],
      body: `Two people of the same Type ${ennObj.num} look noticeably different once priorities enter the picture. Yours puts ${PLAIN_INSTINCT_PHRASE[stackOrder.dom]} upfront, while ${lcFirst(INSTINCT_DRIVE_META[stackOrder.blind].blindTell)}`
    });
  } else if (mbtiObj && stackOrder && !hasSky && !ennObj) {
    cards.push({
      id: "braid-mbti-inst",
      kind: "contrast",
      badge: "Signature Nuance",
      title: `${mbtiObj.code} Attention & ${INSTINCT_DRIVE_META[stackOrder.dom].shortName}`,
      systemPills: [mbtiObj.code, profile.instinct],
      body: `Putting ${mbtiObj.title} curiosity together with ${INSTINCT_DRIVE_META[stackOrder.dom].shortName} priorities aims your mental focus straight at ${PLAIN_INSTINCT_PHRASE[stackOrder.dom]}. ${INSTINCT_DRIVE_META[stackOrder.blind].blindTell}`
    });
  }

  // Sky-only multi-planet tension/harmony card when typology layers are skipped
  if (hasSky && !mbtiObj && !ennObj && profile.items.sun && profile.items.moon && profile.items.mars) {
    const sunMoon = getAspectFlavorPlain(profile.items.sun.lon, profile.items.moon.lon);
    cards.push({
      id: "braid-sky-only",
      kind: sunMoon?.mode === "friction" ? "contrast" : "reinforce",
      badge: sunMoon ? sunMoon.name : "Core Balance",
      title: `${profile.items.sun.signName} Sun & ${profile.items.moon.signName} Moon Balance`,
      systemPills: [`${profile.items.sun.signName} Sun`, `${profile.items.moon.signName} Moon`],
      body: sunMoon
        ? `Your Sun in ${profile.items.sun.signName} and Moon in ${profile.items.moon.signName} ${sunMoon.plain}, tying daylight ambition directly to how you decompress at night.`
        : `Your ${profile.items.sun.signName} Sun and ${profile.items.moon.signName} Moon move in distinct lanes, giving you separate gears for public focus and private recovery.`
    });
  }

  return cards.slice(0, 4);
}

export function computeSelfLayerCrossRef(profile, rawKeyA, rawKeyB) {
  const traits = listProfileActiveTraits(profile);
  const tA = traits.find(t => t.key === rawKeyA) || traits[0];
  const tB = traits.find(t => t.key === rawKeyB) || traits.find(t => t.key !== tA?.key) || tA;
  if (!tA || !tB) return null;

  if (tA.key === tB.key) {
    return {
      leftTrait: tA,
      rightTrait: tB,
      badge: "Single Focus",
      headline: tA.title,
      paragraphs: [tA.plainSummary, "Pick two different traits above to explore how separate parts of your chart and psychology interact together."]
    };
  }

  // Sky vs Sky geometric relation
  if (tA.key.startsWith("sky:") && tB.key.startsWith("sky:") && Number.isFinite(tA.lon) && Number.isFinite(tB.lon)) {
    const asp = getAspectFlavorPlain(tA.lon, tB.lon);
    return {
      leftTrait: tA,
      rightTrait: tB,
      badge: asp ? asp.name : "Independent Gears",
      headline: `${tA.shortPill} & ${tB.shortPill}`,
      paragraphs: [
        `${tA.plainSummary} ${tB.plainSummary}`,
        asp
          ? `Across your birth sky, these two placements ${asp.plain}. Notice how choices around ${tA.roleWord} quickly shape ${tB.roleWord}.`
          : `Placed at wide separation on your wheel, ${tA.shortPill} and ${tB.shortPill} act as two independent gears you can switch between intentionally.`
      ]
    };
  }

  if (tA.isStress || tB.isStress) {
    const stressTrait = tA.isStress ? tA : tB;
    const steadyTrait = tA.isStress ? tB : tA;
    const tip = STRESS_DEESCALATION[stressTrait.fnCode] || "Slow down and confirm assumptions plainly before reacting.";
    const sameSelfRole = stressTrait.roleWord === steadyTrait.roleWord;
    return {
      leftTrait: tA,
      rightTrait: tB,
      badge: `${steadyTrait.group} x Pressure Tell`,
      headline: `How ${steadyTrait.shortPill} Meets ${stressTrait.shortPill}`,
      paragraphs: [
        `${steadyTrait.plainSummary} Under heavy strain, ${lcFirst(stressTrait.plainSummary)}`,
        sameSelfRole
          ? `Because both patterns touch ${stressTrait.roleWord}, fatigue can escalate quickly if you skip a pause. ${tip}`
          : `Watching how ${steadyTrait.roleWord} reacts when ${stressTrait.roleWord} surfaces keeps a tiring week from snowballing. ${tip}`
      ]
    };
  }

  return {
    leftTrait: tA,
    rightTrait: tB,
    badge: `${tA.group} x ${tB.group}`,
    headline: `How ${tA.shortPill} Meets ${tB.shortPill}`,
    paragraphs: [
      `${tA.plainSummary} Alongside that, ${lcFirst(tB.plainSummary)}`,
      tA.roleWord === tB.roleWord
        ? `When both are active on an ordinary week, they converge directly on ${tA.roleWord}. Keeping that shared anchor balanced prevents over-correction.`
        : `When both are active on an ordinary week, your focus on ${tA.roleWord} pairs directly with ${tB.roleWord}. Keeping both visible helps prevent one strength from crowding out the other.`
    ]
  };
}

// ============================================================================
// Pillar 2: Relationship Analysis (Romantic | Platonic | Professional) + A x B Explorer
// ============================================================================

const INSTINCT_BY_CONTEXT = {
  romantic: {
    sp: "comfort at home, sleep, shared finances, and steady routines",
    sx: "magnetic pull, undivided attention, and emotional intensity",
    so: "shared social circles, warmth with family, and feeling like a visible team"
  },
  platonic: {
    sp: "comfortable hangouts, practical reliability, and low-key routines",
    sx: "deep one-on-one talks, intense shared hobbies, and unfiltered candor",
    so: "group traditions, mutual friends, and reading the room together"
  },
  professional: {
    sp: "clean logistics, budget discipline, and predictable pacing",
    sx: "high-stakes creative bets, sharp focus, and pushing big ideas all the way",
    so: "team morale, stakeholder alignment, and clear cross-group communication"
  }
};

const ENN_CENTER_BY_CONTEXT = {
  romantic: {
    Gut: "instinctive boundaries and physical peace",
    Heart: "felt appreciation and emotional closeness",
    Head: "predictable trust and clear reassurance"
  },
  platonic: {
    Gut: "easy honesty and mutual respect",
    Heart: "loyalty and genuine personal recognition",
    Head: "shared curiosity and dependable candor"
  },
  professional: {
    Gut: "clean ownership and high-integrity execution",
    Heart: "recognition, morale, and audience awareness",
    Head: "rigorous planning and risk foresight"
  }
};

export function getRelationshipPresetPairs(profileA, profileB, rawContext = "romantic") {
  const ctx = normalizeContext(rawContext);
  const presets = [];
  const hasA = k => listProfileActiveTraits(profileA).some(t => t.key === k);
  const hasB = k => listProfileActiveTraits(profileB).some(t => t.key === k);
  const addIf = (id, label, keyA, keyB) => {
    if (hasA(keyA) && hasB(keyB)) presets.push({ id, label, keyA, keyB });
  };

  if (ctx === "romantic") {
    addIf("rom-chem", "Warmth & Spark", "sky:venus", "sky:mars");
    addIf("rom-home", "Emotional Home", "sky:moon", "sky:moon");
    addIf("rom-care", "Affection & Care", "sky:venus", "sky:moon");
    addIf("rom-rhythm", "Home & Daily Rhythm", "inst:stack", "inst:stack");
    addIf("rom-needs", "Core Needs", "enn:core", "enn:core");
    addIf("rom-repair", "Repair Under Stress", "mbti:stress", "mbti:stress");
    addIf("rom-mind", "Mind x Mind", "mbti:lead", "mbti:lead");
    addIf("rom-support", "Support Style", "mbti:aux", "enn:core");
  } else if (ctx === "platonic") {
    addIf("plat-talk", "Conversation & Banter", "sky:mercury", "sky:mercury");
    addIf("plat-mind", "Shared Wavelength", "mbti:lead", "mbti:lead");
    addIf("plat-tempo", "Hangout Tempo", "inst:stack", "inst:stack");
    addIf("plat-loyalty", "Loyalty & Values", "enn:core", "enn:core");
    addIf("plat-humor", "Mood & Humor", "sky:moon", "sky:mercury");
    addIf("plat-friction", "When Friction Hits", "mbti:aux", "mbti:stress");
    addIf("plat-sun", "Purpose & Energy", "sky:sun", "sky:sun");
  } else {
    addIf("pro-decision", "Decision Style", "mbti:lead", "mbti:lead");
    addIf("pro-exec", "Strategy x Execution", "mbti:lead", "sky:mars");
    addIf("pro-feedback", "Feedback & Candor", "sky:mercury", "sky:mercury");
    addIf("pro-standards", "Standards & Accountability", "sky:saturn", "sky:sun");
    addIf("pro-priority", "Work Priorities", "inst:stack", "inst:stack");
    addIf("pro-stress", "Deadline Stress", "mbti:stress", "mbti:stress");
    addIf("pro-motive", "Core Motivation", "enn:core", "enn:core");
    addIf("pro-pace", "Execution Pace", "sky:mars", "sky:saturn");
  }

  if (!presets.length) {
    const tA = listProfileActiveTraits(profileA)[0];
    const tB = listProfileActiveTraits(profileB)[0];
    if (tA && tB) presets.push({ id: "first-pair", label: "Core Match", keyA: tA.key, keyB: tB.key });
  }

  return presets.slice(0, 6);
}

export function buildRelationshipMultisystem(profileA, profileB, rawContext = "romantic", synastryBundle = null, magiCoupleBundle = null) {
  const context = normalizeContext(rawContext);
  const contextMeta = RELATIONSHIP_CONTEXTS[context];
  const hasBothSky = !profileA.isTypologyOnly && !profileB.isTypologyOnly && Boolean(profileA.items?.sun && profileB.items?.sun);

  const presets = getRelationshipPresetPairs(profileA, profileB, context);
  const defaultRelPair = presets[0] ? { keyA: presets[0].keyA, keyB: presets[0].keyB } : { keyA: "", keyB: "" };

  const cogBridge = buildCoupleCognitiveBridge(profileA.mbti, profileB.mbti, profileA.name, profileB.name, context);
  const plainMindShorthand = cogBridge
    ? (cogBridge.sharedFunctions.length >= 2
        ? `{{PERSON_A}} (${cogBridge.typeA.code}) and {{PERSON_B}} (${cogBridge.typeB.code}) share ${cogBridge.sharedFunctions.slice(0, 2).map(fn => FUNCTION_META[fn].shortTag.toLowerCase()).join(" and ")}, giving you quick mutual shorthand.`
        : `{{PERSON_A}} (${cogBridge.typeA.code}) and {{PERSON_B}} (${cogBridge.typeB.code}) approach problems from complementary angles, pairing ${FUNCTION_META[cogBridge.typeA.stack[0]].shortTag.toLowerCase()} with ${FUNCTION_META[cogBridge.typeB.stack[0]].shortTag.toLowerCase()}.`)
    : "";
  const plainMindRepair = cogBridge
    ? `Under pressure, {{PERSON_A}} falls back on ${FUNCTION_META[cogBridge.typeA.stack[0]].shortTag.toLowerCase()} while {{PERSON_B}} reaches for ${FUNCTION_META[cogBridge.typeB.stack[0]].shortTag.toLowerCase()}. Naming upfront whether you want open exploration or a settled call prevents cross-talk.`
    : "";
  const ennA = profileA.ennCore ? ENNEAGRAM_CORES[profileA.ennCore] : null;
  const ennB = profileB.ennCore ? ENNEAGRAM_CORES[profileB.ennCore] : null;
  const instA = getStackOrder(profileA.instinct);
  const instB = getStackOrder(profileB.instinct);
  const instCtxMap = INSTINCT_BY_CONTEXT[context];
  const centerCtxMap = ENN_CENTER_BY_CONTEXT[context];

  // Overview tailored by relationship lens + active systems
  const overview = [];
  const topSyn = synastryBundle?.synastryLinks?.[0];
  const topSynTag = topSyn ? (ASPECT_META[topSyn.aspectType]?.friendlyTag || topSyn.tag || topSyn.aspectType || "strong alignment").toLowerCase() : "";
  const topChiron = magiCoupleBundle?.chironLinks?.[0];

  if (context === "romantic") {
    if (hasBothSky && topSyn) {
      overview.push(
        `In close romance, {{PERSON_A}} and {{PERSON_B}} feel immediate magnetism where {{PERSON_A}}'s ${profileA.items[topSyn.aNode].signName} ${profileA.items[topSyn.aNode].name} meets {{PERSON_B}}'s ${profileB.items[topSyn.bNode].signName} ${profileB.items[topSyn.bNode].name}.`
      );
    } else if (hasBothSky && topChiron) {
      overview.push(
        `In romance, {{PERSON_A}} and {{PERSON_B}} share steady affection and personal recognition centered around ${topChiron.partnerName} and Chiron.`
      );
    } else if (cogBridge) {
      overview.push(`At home and in romance, ${lcFirst(plainMindShorthand)}`);
    } else {
      overview.push(`{{PERSON_A}} and {{PERSON_B}} bring distinct emotional cadences together in romantic life, balancing closeness with personal breathing room.`);
    }
  } else if (context === "platonic") {
    if (cogBridge) {
      overview.push(
        `As friends, ${lcFirst(plainMindShorthand)} Conversations move easily between candid stories and practical check-ins.`
      );
    } else if (hasBothSky && topSyn) {
      overview.push(
        `In friendship, {{PERSON_A}}'s ${profileA.items[topSyn.aNode].signName} ${profileA.items[topSyn.aNode].name} and {{PERSON_B}}'s ${profileB.items[topSyn.bNode].signName} ${profileB.items[topSyn.bNode].name} set an easy, candid rhythm.`
      );
    } else {
      overview.push(`As friends, {{PERSON_A}} and {{PERSON_B}} trade honest viewpoints that keep hangouts lively without social performance.`);
    }
  } else {
    if (cogBridge) {
      overview.push(
        `On shared work, ${lcFirst(plainMindShorthand)} Splitting discovery from execution turns early ideas into shipped results.`
      );
    } else if (hasBothSky && topSyn) {
      overview.push(
        `Working side by side, {{PERSON_A}}'s ${profileA.items[topSyn.aNode].signName} ${profileA.items[topSyn.aNode].name} engages {{PERSON_B}}'s ${profileB.items[topSyn.bNode].signName} ${profileB.items[topSyn.bNode].name} around accountability and output.`
      );
    } else {
      overview.push(`Working together, {{PERSON_A}} and {{PERSON_B}} move fastest when decision rights and deadlines are named explicitly.`);
    }
  }

  // Second overview paragraph tailored cleanly by lens
  const parts2 = [];
  if (ennA && ennB) {
    const focusA = centerCtxMap[ennA.center] || ennA.center.toLowerCase();
    const focusB = centerCtxMap[ennB.center] || ennB.center.toLowerCase();
    if (context === "professional") {
      parts2.push(`At work, {{PERSON_A}} pushes for ${focusA} (Type ${ennA.num}) while {{PERSON_B}} optimizes for ${focusB} (Type ${ennB.num}).`);
    } else if (context === "platonic") {
      parts2.push(`In friendship, {{PERSON_A}} values ${focusA} (Type ${ennA.num}) while {{PERSON_B}} leans toward ${focusB} (Type ${ennB.num}).`);
    } else {
      parts2.push(`Emotionally, {{PERSON_A}} seeks ${focusA} (Type ${ennA.num}) while {{PERSON_B}} prioritizes ${focusB} (Type ${ennB.num}).`);
    }
  }
  if (instA && instB) {
    const alignedLead = instA.dom === instB.dom;
    if (context === "professional") {
      parts2.push(
        alignedLead
          ? `Both naturally prioritize ${instCtxMap[instA.dom]} on active projects, making day-to-day coordination straightforward.`
          : `On projects, {{PERSON_A}} watches ${instCtxMap[instA.dom]} first while {{PERSON_B}} leads with ${instCtxMap[instB.dom]}.`
      );
    } else if (context === "platonic") {
      parts2.push(
        alignedLead
          ? `Both gravitate toward ${instCtxMap[instA.dom]}, giving shared time an effortless natural groove.`
          : `When hanging out, {{PERSON_A}} leans toward ${instCtxMap[instA.dom]} while {{PERSON_B}} brings energy for ${instCtxMap[instB.dom]}.`
      );
    } else {
      parts2.push(
        alignedLead
          ? `In daily life, both put ${instCtxMap[instA.dom]} first, creating natural agreement on shared evenings and plans.`
          : `Day to day, {{PERSON_A}} puts ${instCtxMap[instA.dom]} first while {{PERSON_B}} leads with ${instCtxMap[instB.dom]}.`
      );
    }
  }
  if (!parts2.length) {
    parts2.push(
      context === "professional"
        ? `Use the cross-reference explorer below to test how decision speed, standards, and stress tells hold up under real deadlines.`
        : context === "platonic"
          ? `Use the cross-reference explorer below to see where humor comes easily and where candid translation protects long-term loyalty.`
          : `Use the cross-reference explorer below to inspect how affection, everyday habits, and repair interact.`
    );
  }
  overview.push(parts2.join(" "));

  // Three Core Takeaway Bento Cards (distinct title, badge, and body per lens)
  let card1;
  let card2;
  if (context === "professional") {
    card1 = {
      num: "01",
      title: "Decision & Speed",
      badge: "Alignment",
      body: cogBridge
        ? `${plainMindShorthand} Agreeing upfront on what counts as "done" lets both people move quickly without second-guessing.`
        : hasBothSky && topSyn
          ? `{{PERSON_A}}'s ${profileA.items[topSyn.aNode].name} and {{PERSON_B}}'s ${profileB.items[topSyn.bNode].name} connect directly around ${topSynTag} when tackling shared deliverables.`
          : `Clear scope and early decision ownership let your contrasting strengths turn into steady output.`
    };
    card2 = {
      num: "02",
      title: "Deadline Friction",
      badge: "Watch Early",
      body: ennA && ennB
        ? (ennA.center === ennB.center
            ? `Sharing the ${ennA.center.toLowerCase()} center means both tighten up over the same project stakes, so separating problem critique from personal blame keeps sprints calm.`
            : `Under crunch time, {{PERSON_A}}'s focus on ${centerCtxMap[ennA.center]} can clash with {{PERSON_B}}'s pull toward ${centerCtxMap[ennB.center]} unless tradeoffs are named plainly.`)
        : cogBridge
          ? plainMindRepair
          : `Pacing differences during busy weeks look deliberate once both collaborators know who owns the call.`
    };
  } else if (context === "platonic") {
    card1 = {
      num: "01",
      title: "Banter & Wavelength",
      badge: "Friendship",
      body: cogBridge
        ? `${plainMindShorthand} Unhurried conversations turn small observations into shared running jokes.`
        : hasBothSky && topSyn
          ? `{{PERSON_A}}'s ${profileA.items[topSyn.aNode].name} and {{PERSON_B}}'s ${profileB.items[topSyn.bNode].name} spark lively conversation around ${topSynTag}.`
          : `Easy candor and complementary perspectives keep time together relaxed and authentic.`
    };
    card2 = {
      num: "02",
      title: "Honest Boundaries",
      badge: "Watch Early",
      body: ennA && ennB
        ? (ennA.center === ennB.center
            ? `Sharing the ${ennA.center.toLowerCase()} center means both feel sensitive to the same slights, so plain check-ins keep minor misunderstandings from lingering.`
            : `When stress spikes, {{PERSON_A}} reacts around ${centerCtxMap[ennA.center]} while {{PERSON_B}} tracks ${centerCtxMap[ennB.center]}, so naming what you need avoids quiet drift.`)
        : cogBridge
          ? plainMindRepair
          : `Social energy rises and dips on different cycles; giving each other low-pressure breathing room keeps loyalty steady.`
    };
  } else {
    card1 = {
      num: "01",
      title: "Chemistry & Pull",
      badge: "Attraction",
      body: hasBothSky && topSyn
        ? `{{PERSON_A}}'s ${profileA.items[topSyn.aNode].name} and {{PERSON_B}}'s ${profileB.items[topSyn.bNode].name} spark immediate attraction around ${topSynTag}.`
        : cogBridge
          ? `${plainMindShorthand} Shared curiosity keeps affection lively well past the early months.`
          : `Your contrasting warmth and emotional styles create steady curiosity and magnetic pull.`
    };
    card2 = {
      num: "02",
      title: "Friction & Repair",
      badge: "When Tense",
      body: ennA && ennB
        ? (ennA.center === ennB.center
            ? `Sharing the ${ennA.center.toLowerCase()} center means both guard the same tender spots, so speaking expectations aloud early prevents quiet stalemates at home.`
            : `When hurt or tired, {{PERSON_A}} protects ${centerCtxMap[ennA.center]} while {{PERSON_B}} looks for ${centerCtxMap[ennB.center]}; naming that gap speeds up repair.`)
        : cogBridge
          ? plainMindRepair
          : `Differences in evening pacing feel caring once both people know how the other winds down.`
    };
  }

  const takeaways = [
    card1,
    card2,
    {
      num: "03",
      title: context === "professional" ? "Division of Ownership" : context === "platonic" ? "Hangout Rhythm" : "Home & Care Habit",
      badge: contextMeta.label,
      body: buildRelationshipPlaybook(context, { ennA, ennB, instA, instB, cogBridge })
    }
  ];

  // Drive comparison card (distinct framing per lens)
  const driveSection = ennA && ennB
    ? {
        headline: `${profileA.ennWing || `Type ${ennA.num}`} & ${profileB.ennWing || `Type ${ennB.num}`}`,
        sharedCenter: ennA.center === ennB.center,
        paragraphs: [
          context === "professional"
            ? `On shared deliverables, {{PERSON_A}} defends ${lcFirst(ennA.coreDrive).replace(/\.$/, "")}, while {{PERSON_B}} anchors on ${lcFirst(ennB.coreDrive).replace(/\.$/, "")}.`
            : context === "platonic"
              ? `In friendship, {{PERSON_A}} lights up around ${lcFirst(ennA.coreDrive).replace(/\.$/, "")}, whereas {{PERSON_B}} leans into ${lcFirst(ennB.coreDrive).replace(/\.$/, "")}.`
              : `In closeness, {{PERSON_A}} protects ${lcFirst(ennA.coreDrive).replace(/\.$/, "")}, whereas {{PERSON_B}} focuses on ${lcFirst(ennB.coreDrive).replace(/\.$/, "")}.`,
          context === "professional"
            ? `Under deadline load, watch the two reflex gears: ${lcFirst(ennA.stressShift)} Meanwhile, for {{PERSON_B}}, ${lcFirst(ennB.stressShift)}`
            : context === "platonic"
              ? `During stressful stretches, notice both patterns without taking them personally: ${lcFirst(ennA.stressShift)} For {{PERSON_B}}, ${lcFirst(ennB.stressShift)}`
              : `During heated moments at home, watch the two reflex gears: ${lcFirst(ennA.stressShift)} For {{PERSON_B}}, ${lcFirst(ennB.stressShift)}`
        ]
      }
    : null;

  // Instincts comparison card (zero "partners" leakage in Platonic or Professional)
  const instinctSection = instA && instB
    ? {
        headline: `${profileA.instinct} & ${profileB.instinct}`,
        alignedTop: instA.dom === instB.dom,
        sharedBlind: instA.blind === instB.blind ? instA.blind : "",
        paragraphs: [
          instA.dom === instB.dom
            ? (context === "professional"
                ? `On shared projects, both {{PERSON_A}} and {{PERSON_B}} lead with ${INSTINCT_DRIVE_META[instA.dom].shortName.toLowerCase()}, putting first attention on ${instCtxMap[instA.dom]}.`
                : context === "platonic"
                  ? `As friends, both {{PERSON_A}} and {{PERSON_B}} lead with ${INSTINCT_DRIVE_META[instA.dom].shortName.toLowerCase()}, tuning naturally into ${instCtxMap[instA.dom]}.`
                  : `In romantic life, both {{PERSON_A}} and {{PERSON_B}} lead with ${INSTINCT_DRIVE_META[instA.dom].shortName.toLowerCase()}, putting immediate care toward ${instCtxMap[instA.dom]}.`)
            : (context === "professional"
                ? `At work, {{PERSON_A}} tracks ${instCtxMap[instA.dom]} first while {{PERSON_B}} drives ${instCtxMap[instB.dom]}, giving the collaboration broad practical reach.`
                : context === "platonic"
                  ? `In friendship, {{PERSON_A}} reaches first for ${instCtxMap[instA.dom]} while {{PERSON_B}} favors ${instCtxMap[instB.dom]}, keeping shared plans varied.`
                  : `In daily life, {{PERSON_A}} prioritizes ${instCtxMap[instA.dom]} while {{PERSON_B}} reaches first for ${instCtxMap[instB.dom]}, covering different bases at home.`),
          instA.blind === instB.blind
            ? (context === "professional"
                ? `Shared team blind spot to schedule deliberately: ${lcFirst(INSTINCT_DRIVE_META[instA.blind].blindTell)}`
                : `Shared blind spot to calendar intentionally: ${lcFirst(INSTINCT_DRIVE_META[instA.blind].blindTell)}`)
            : (context === "professional"
                ? `Where {{PERSON_A}} skips past ${INSTINCT_DRIVE_META[instA.blind].shortName.toLowerCase()}, {{PERSON_B}} naturally keeps tabs on it, strengthening the team when roles are explicit.`
                : `Where {{PERSON_A}} tunes out ${INSTINCT_DRIVE_META[instA.blind].shortName.toLowerCase()}, {{PERSON_B}} naturally notices it, balancing ordinary weeks when appreciated.`)
        ]
      }
    : null;

  return {
    context,
    contextMeta,
    hasBothSky,
    overview,
    takeaways,
    cogBridge,
    driveSection,
    instinctSection,
    presets,
    defaultRelPair
  };
}

function buildRelationshipPlaybook(context, { ennA, ennB, instA, instB }) {
  if (context === "professional") {
    if (instA && instB && instA.dom !== instB.dom) {
      return `Split ownership cleanly by natural focus: let {{PERSON_A}} anchor ${INSTINCT_BY_CONTEXT.professional[instA.dom]} and let {{PERSON_B}} drive ${INSTINCT_BY_CONTEXT.professional[instB.dom]}, syncing on a brief weekly checkpoint.`;
    }
    return `Separate open discovery sessions from execution reviews so neither collaborator feels cut short during exploration or stalled when shipping.`;
  }
  if (context === "platonic") {
    if (instA && instB && instA.blind === instB.blind) {
      return `Keep simple traditions on the calendar: because both overlook ${INSTINCT_DRIVE_META[instA.blind].shortName.toLowerCase()} during busy seasons, a standing low-key hangout keeps the friendship close.`;
    }
    return `Keep direct humor alive while respecting how differently each person recharges after heavy weeks; relaxed hangs beat forced small talk.`;
  }
  if (ennA && ennB && (ennA.num === 8 || ennB.num === 8 || ennA.num === 5 || ennB.num === 5)) {
    return `Say upfront whether a talk needs problem-solving or quiet closeness, and protect guilt-free solo decompression alongside unhurried evenings together.`;
  }
  return `Check in plainly on how the week feels before silent tension piles up; consistent small gestures of care outweigh dramatic fixes.`;
}

function adaptTraitForContext(trait, context) {
  if (!trait || trait.key !== "sky:venus" || context === "romantic") return trait;
  const roleWord = context === "professional"
    ? "aesthetic judgment and rapport"
    : "shared taste and diplomacy";
  return {
    ...trait,
    roleWord,
    plainSummary: String(trait.plainSummary || "").replace(/affection & taste/gi, roleWord)
  };
}

export function computeCrossPersonPairReading(profileA, profileB, rawKeyA, rawKeyB, rawContext = "romantic") {
  const context = normalizeContext(rawContext);
  const contextMeta = RELATIONSHIP_CONTEXTS[context];
  const traitsA = listProfileActiveTraits(profileA);
  const traitsB = listProfileActiveTraits(profileB);
  const tA = adaptTraitForContext(traitsA.find(t => t.key === rawKeyA) || traitsA[0], context);
  const tB = adaptTraitForContext(traitsB.find(t => t.key === rawKeyB) || traitsB[0], context);
  if (!tA || !tB) return null;

  const paras = [];
  let badge = `${tA.group} x ${tB.group}`;
  const sameRole = tA.roleWord === tB.roleWord;
  const samePill = tA.shortPill === tB.shortPill;
  const isStressA = Boolean(tA.isStress);
  const isStressB = Boolean(tB.isStress);
  const instCtxMap = INSTINCT_BY_CONTEXT[context];
  const ctxPrefix = context === "professional"
    ? "On shared work,"
    : context === "platonic"
      ? "In friendship,"
      : "In romance,";

  // Case 1: Sky x Sky (exact degree aspect geometry!)
  if (tA.key.startsWith("sky:") && tB.key.startsWith("sky:") && Number.isFinite(tA.lon) && Number.isFinite(tB.lon)) {
    const asp = getAspectFlavorPlain(tA.lon, tB.lon);
    badge = asp ? `Sky ${asp.name}` : "Distinct Sky Rhythms";
    paras.push(
      samePill
        ? `{{PERSON_A}} and {{PERSON_B}} share ${tA.shortPill}. ${tA.plainSummary}${tB.plainSummary !== tA.plainSummary ? ` ${tB.plainSummary}` : ""}`
        : `{{PERSON_A}}'s ${tA.shortPill} meets {{PERSON_B}}'s ${tB.shortPill}. ${tA.plainSummary} ${tB.plainSummary}`
    );
    if (asp) {
      if (context === "professional") {
        paras.push(
          sameRole
            ? `Across both charts, these placements ${asp.plain}. On projects, both people bring immediate mutual focus around ${tA.roleWord}, making shared standards easy to define.`
            : `Across both charts, these placements ${asp.plain}. At work, {{PERSON_A}}'s ${tA.roleWord} engages {{PERSON_B}}'s ${tB.roleWord} directly when solving problems together.`
        );
      } else if (context === "platonic") {
        paras.push(
          sameRole
            ? `Across both charts, these placements ${asp.plain}. As friends, both people share an instinctive pulse around ${tA.roleWord}.`
            : `Across both charts, these placements ${asp.plain}. In conversation, {{PERSON_A}}'s ${tA.roleWord} sparks lively exchange with {{PERSON_B}}'s ${tB.roleWord}.`
        );
      } else {
        paras.push(
          sameRole
            ? `Across both charts, these placements ${asp.plain}. In closeness, both feel immediate recognition around ${tA.roleWord}.`
            : `Across both charts, these placements ${asp.plain}. In romance, {{PERSON_A}}'s ${tA.roleWord} wakes up {{PERSON_B}}'s ${tB.roleWord} right away.`
        );
      }
    } else {
      paras.push(
        sameRole
          ? `Positioned outside tight alignment, ${ctxPrefix.toLowerCase()} {{PERSON_A}} and {{PERSON_B}} each handle ${tA.roleWord} at an independent tempo.`
          : `Positioned outside tight geometric alignment, ${ctxPrefix.toLowerCase()} {{PERSON_A}}'s ${tA.roleWord} and {{PERSON_B}}'s ${tB.roleWord} give each person room to operate independently.`
      );
    }
  } else if (tA.fnCode && tB.fnCode && (isStressA || isStressB)) {
    // Case 2a/2b: Pressure Tell x Pressure Tell or Steady Habit x Pressure Tell (checked before fnCode equality!)
    if (isStressA && isStressB) {
      const sameStressFn = tA.fnCode === tB.fnCode;
      badge = sameStressFn ? "Shared Pressure Tell" : "Different Stress Tells";
      paras.push(
        sameStressFn
          ? `Under overload, both {{PERSON_A}} and {{PERSON_B}} run into ${tA.roleWord}: ${lcFirst(FUNCTION_META[tA.fnCode].underStress)}`
          : `Under overload, {{PERSON_A}}'s blind spot centers on ${tA.roleWord} (${lcFirst(FUNCTION_META[tA.fnCode].underStress).replace(/\.$/, "")}), while {{PERSON_B}}'s shows up around ${tB.roleWord} (${lcFirst(FUNCTION_META[tB.fnCode].underStress).replace(/\.$/, "")}).`
      );
      paras.push(
        sameStressFn
          ? `${ctxPrefix} strain hits the exact same spot, so pause high-stakes debates until both people step back for air. ${STRESS_DEESCALATION[tA.fnCode]}`
          : `${ctxPrefix} keeping those two pressure tells separate stops ordinary fatigue from turning into blame. ${STRESS_DEESCALATION[tA.fnCode]} On {{PERSON_B}}'s side, ${lcFirst(STRESS_DEESCALATION[tB.fnCode])}`
      );
    } else {
      const stressSide = isStressA ? tA : tB;
      const steadySide = isStressA ? tB : tA;
      const stressPerson = isStressA ? "{{PERSON_A}}" : "{{PERSON_B}}";
      const steadyPerson = isStressA ? "{{PERSON_B}}" : "{{PERSON_A}}";
      const sameFn = stressSide.fnCode === steadySide.fnCode;
      badge = sameFn ? "Strength Meets Stress Blind Spot" : "Lead Habit Meets Pressure Tell";
      paras.push(
        sameFn
          ? `${steadyPerson} relies steadily on ${PLAIN_FN_PHRASE[steadySide.fnCode]}, whereas that exact area becomes ${stressPerson}'s pressure blind spot: ${lcFirst(FUNCTION_META[stressSide.fnCode].underStress)}`
          : `${steadyPerson} uses ${PLAIN_FN_PHRASE[steadySide.fnCode]} comfortably, while under heavy load ${stressPerson} hits ${stressSide.roleWord}: ${lcFirst(FUNCTION_META[stressSide.fnCode].underStress)}`
      );
      paras.push(
        sameFn
          ? `${ctxPrefix} ${steadyPerson} helps most by skipping quick lectures on what feels effortless to them. ${STRESS_DEESCALATION[stressSide.fnCode]}`
          : `${ctxPrefix} spotting ${stressPerson}'s stress signal early keeps ${steadyPerson} from misreading exhaustion as indifference. ${STRESS_DEESCALATION[stressSide.fnCode]}`
      );
    }
  } else if (tA.fnCode && tB.fnCode) {
    // Case 2c: MBTI Lead/Aux x MBTI Lead/Aux
    badge = tA.fnCode === tB.fnCode ? "Exact Shared Habit" : "Mind Cross-Reference";
    paras.push(
      tA.fnCode === tB.fnCode
        ? `Both {{PERSON_A}} and {{PERSON_B}} naturally rely on ${FUNCTION_META[tA.fnCode].shortTag.toLowerCase()} (${PLAIN_FN_PHRASE[tA.fnCode]}).`
        : `{{PERSON_A}} brings ${FUNCTION_META[tA.fnCode].shortTag.toLowerCase()} (${PLAIN_FN_PHRASE[tA.fnCode]}), meeting {{PERSON_B}}'s habit of ${PLAIN_FN_PHRASE[tB.fnCode]}.`
    );
    if (tA.fnCode === tB.fnCode || sameRole) {
      paras.push(
        context === "professional"
          ? `Because both default to ${tA.roleWord}, project reviews skip long translation and align on criteria quickly.`
          : context === "platonic"
            ? `Because both share ${tA.roleWord}, conversations pick up mid-thought without needing extra explanation.`
            : `Because both reach for ${tA.roleWord} here, everyday talks move straight to mutual understanding.`
      );
    } else {
      paras.push(
        context === "professional"
          ? `In working sessions, this explains why {{PERSON_A}} pushes ${tA.roleWord} while {{PERSON_B}} checks ${tB.roleWord} before signing off.`
          : context === "platonic"
            ? `In conversation, noticing that {{PERSON_A}} leans on ${tA.roleWord} while {{PERSON_B}} tracks ${tB.roleWord} turns differences into great banter.`
            : `In close conversations, seeing that {{PERSON_A}} leans on ${tA.roleWord} while {{PERSON_B}} prioritizes ${tB.roleWord} prevents talking past each other.`
      );
    }
  } else if (tA.ennCore && tB.ennCore) {
    // Case 3: Enneagram x Enneagram
    const cA = ENNEAGRAM_CORES[tA.ennCore];
    const cB = ENNEAGRAM_CORES[tB.ennCore];
    const sameCore = tA.ennCore === tB.ennCore;
    badge = sameCore ? `Shared Type ${tA.ennCore}` : (cA.center === cB.center ? `Shared ${cA.center} Center` : `${cA.center} x ${cB.center}`);
    paras.push(
      sameCore
        ? `Both {{PERSON_A}} and {{PERSON_B}} share ${tA.shortPill} motivation in the ${cA.center.toLowerCase()} center, protecting ${tA.roleWord} (${lcFirst(cA.coreDrive).replace(/\.$/, "")}).`
        : `{{PERSON_A}} moves from ${cA.center.toLowerCase()}-center motivation around ${tA.roleWord} (${lcFirst(cA.coreDrive).replace(/\.$/, "")}), while {{PERSON_B}} anchors on ${cB.center.toLowerCase()}-center focus around ${tB.roleWord} (${lcFirst(cB.coreDrive).replace(/\.$/, "")}).`
    );
    paras.push(
      cA.center === cB.center
        ? `${ctxPrefix} both carry an intuitive feel for why these stakes matter, turning spoken expectations into solid trust.`
        : `${ctxPrefix} translating across ${cA.center.toLowerCase()} and ${cB.center.toLowerCase()} priorities prevents misreading protective habits as lack of care.`
    );
  } else if (tA.stackOrder && tB.stackOrder) {
    // Case 4: Instinct x Instinct
    const sameStack = tA.instCode === tB.instCode;
    const sameDom = tA.stackOrder.dom === tB.stackOrder.dom;
    badge = sameStack ? "Shared Everyday Stack" : (sameDom ? "Shared Lead Drive" : "Everyday Rhythm Contrast");
    paras.push(
      sameStack
        ? `Both {{PERSON_A}} and {{PERSON_B}} share the ${tA.shortPill.toLowerCase()} focus, putting ${instCtxMap[tA.stackOrder.dom]} ahead of ${instCtxMap[tA.stackOrder.aux]}.`
        : (sameDom
            ? `Both {{PERSON_A}} and {{PERSON_B}} put ${INSTINCT_DRIVE_META[tA.stackOrder.dom].shortName.toLowerCase()} first, while {{PERSON_A}} turns next to ${INSTINCT_DRIVE_META[tA.stackOrder.aux].shortName.toLowerCase()} and {{PERSON_B}} turns next to ${INSTINCT_DRIVE_META[tB.stackOrder.aux].shortName.toLowerCase()}.`
            : `${ctxPrefix} {{PERSON_A}} focuses first on ${instCtxMap[tA.stackOrder.dom]}, while {{PERSON_B}} prioritizes ${instCtxMap[tB.stackOrder.dom]} ahead of other demands.`)
    );
    paras.push(
      sameStack
        ? `${ctxPrefix} shared attention on ${tA.roleWord} makes weekly habits predictable, while leaving ${INSTINCT_DRIVE_META[tA.stackOrder.blind].shortName.toLowerCase()} easy for both to neglect.`
        : `${ctxPrefix} comparing ${tA.roleWord} alongside ${tB.roleWord} clarifies which tasks run automatically and which need explicit reminders.`
    );
  } else if (isStressA || isStressB) {
    // Case 5a: Cross-System Pair involving a Stress Tell (never frame blind spot as strength; include underStress + de-escalation)
    const stressSide = isStressA ? tA : tB;
    const otherSide = isStressA ? tB : tA;
    const stressPerson = isStressA ? "{{PERSON_A}}" : "{{PERSON_B}}";
    const otherPerson = isStressA ? "{{PERSON_B}}" : "{{PERSON_A}}";
    badge = "Pressure Tell Cross-Reference";
    paras.push(
      isStressA
        ? `Pairing {{PERSON_A}}'s ${tA.shortPill} with {{PERSON_B}}'s ${tB.shortPill}: under heavy strain, ${lcFirst(FUNCTION_META[tA.fnCode].underStress)}`
        : `Pairing {{PERSON_A}}'s ${tA.shortPill} with {{PERSON_B}}'s ${tB.shortPill}: ${tA.plainSummary}`
    );
    const secondIntro = isStressB
      ? `On {{PERSON_B}}'s side under strain, ${lcFirst(FUNCTION_META[tB.fnCode].underStress)}`
      : `On {{PERSON_B}}'s side, ${lcFirst(tB.plainSummary)}`;
    paras.push(
      sameRole
        ? `${secondIntro} ${ctxPrefix} noticing how both sides converge on ${tA.roleWord} keeps tiredness from steering choices. ${STRESS_DEESCALATION[stressSide.fnCode]}`
        : `${secondIntro} ${ctxPrefix} seeing how ${otherPerson}'s ${otherSide.roleWord} meets ${stressPerson}'s ${stressSide.roleWord} keeps fatigue from turning into friction. ${STRESS_DEESCALATION[stressSide.fnCode]}`
    );
  } else {
    // Case 5b: Cross-System Pair
    paras.push(
      `Pairing {{PERSON_A}}'s ${tA.shortPill} with {{PERSON_B}}'s ${tB.shortPill}: ${tA.plainSummary}`
    );
    paras.push(
      sameRole
        ? `On {{PERSON_B}}'s side, ${lcFirst(tB.plainSummary)} ${ctxPrefix} both traits reinforce ${tA.roleWord} from distinct angles.`
        : `On {{PERSON_B}}'s side, ${lcFirst(tB.plainSummary)} ${ctxPrefix} {{PERSON_A}}'s emphasis on ${tA.roleWord} meets {{PERSON_B}}'s ${tB.roleWord} directly.`
    );
  }

  let playbook;
  if (isStressA || isStressB) {
    const primaryStressFn = isStressA ? tA.fnCode : tB.fnCode;
    if (context === "professional") {
      playbook = sameRole || samePill
        ? `Work tip: when deadlines tighten around ${tA.roleWord}, pause status debates for ten minutes. ${STRESS_DEESCALATION[primaryStressFn]}`
        : `Work tip: separate pressure tells (${tA.roleWord} and ${tB.roleWord}) from real disagreement on project goals. ${STRESS_DEESCALATION[primaryStressFn]}`;
    } else if (context === "platonic") {
      playbook = sameRole || samePill
        ? `Friendship tip: when both run into ${tA.roleWord}, give each other low-pressure space first. ${STRESS_DEESCALATION[primaryStressFn]}`
        : `Friendship tip: treat ${tA.shortPill} and ${tB.shortPill} as stress signals, not personal slights. ${STRESS_DEESCALATION[primaryStressFn]}`;
    } else {
      playbook = sameRole || samePill
        ? `Romantic tip: name ${tA.roleWord} aloud early so exhaustion does not harden into distance. ${STRESS_DEESCALATION[primaryStressFn]}`
        : `Romantic tip: recognize ${tA.shortPill} and ${tB.shortPill} as signs of strain before turning them into blame. ${STRESS_DEESCALATION[primaryStressFn]}`;
    }
  } else if (context === "professional") {
    playbook = sameRole
      ? `Work tip: because both share focus on ${tA.roleWord}, decide early who owns the final call and who handles follow-through.`
      : `Work tip: align upfront on what success looks like around ${tA.roleWord} compared with ${tB.roleWord} before splitting execution.`;
  } else if (context === "platonic") {
    playbook = samePill
      ? `Friendship tip: sharing ${tA.shortPill} gives quick banter, while leaving room for differences outside that overlap.`
      : `Friendship tip: enjoy how ${tA.shortPill} and ${tB.shortPill} move at different tempos while keeping check-ins honest.`;
  } else {
    playbook = samePill
      ? `Romantic tip: sharing ${tA.shortPill} feels intuitive quickly, though keeping daily expectations spoken protects closeness.`
      : `Romantic tip: appreciate how ${tA.shortPill} shows care differently from ${tB.shortPill} without asking either person to fake the other's rhythm.`;
  }

  return {
    leftTrait: tA,
    rightTrait: tB,
    badge,
    lensLabel: contextMeta.label,
    headline: `${tA.shortPill} \u00D7 ${tB.shortPill}`,
    paragraphs: paras,
    playbook
  };
}

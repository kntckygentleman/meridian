// Pillar 1 (Whole-Person Multisystem Integration) & Pillar 2 (Romantic / Platonic / Professional Cross-Reference Engine).
// Works seamlessly across full 4-system profiles, Personality-Only profiles (birthSkipped), Astrology-Only, and partial sets.
// All reading prose compiles cleanly under src/voice-guard.js (mode: "reading").

import { normalizeDeg } from "./ephemeris.js";
import { ordinalHouse } from "./houses.js";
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
  sx: "close one-on-one chemistry, deep focus, and absorbing pursuits",
  so: "shared belonging, group morale, and staying tuned in to your circle"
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
      shortPill: `${m.code} Stress Tell`,
      title: `${m.code} Pressure Blind Spot`,
      fnCode: stress,
      mbtiCode: m.code,
      roleWord: "exhaustion recovery",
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
      roleWord: "core emotional motivation",
      plainSummary: `Enneagram ${wTag}${wingTxt} protects ${lcFirst(c.coreDrive)}`
    });
  }

  if (profile.instinct && INSTINCT_STACKS[profile.instinct]) {
    const stackOrder = getStackOrder(profile.instinct);
    const st = INSTINCT_STACKS[profile.instinct];
    list.push({
      key: "inst:stack",
      group: "Everyday Priorities",
      shortPill: `${INSTINCT_DRIVE_META[stackOrder.dom].shortName} Priorities`,
      title: st.label,
      instCode: st.code,
      stackOrder,
      roleWord: "daily attention and energy priorities",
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
      meaning: "Ranks home base, one-on-one depth, and social radar in real life."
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

  return {
    leftTrait: tA,
    rightTrait: tB,
    badge: `${tA.group} x ${tB.group}`,
    headline: `How ${tA.shortPill} Meets ${tB.shortPill}`,
    paragraphs: [
      `${tA.plainSummary} Alongside that, ${lcFirst(tB.plainSummary)}`,
      `When both are active on an ordinary week, your focus on ${tA.roleWord} pairs directly with ${tB.roleWord}. Keeping both visible helps prevent one strength from crowding out the other.`
    ]
  };
}

// ============================================================================
// Pillar 2: Relationship Analysis (Romantic | Platonic | Professional) + A x B Explorer
// ============================================================================

export function getRelationshipPresetPairs(profileA, profileB, rawContext = "romantic") {
  const ctx = normalizeContext(rawContext);
  const presets = [];
  const hasA = k => listProfileActiveTraits(profileA).some(t => t.key === k);
  const hasB = k => listProfileActiveTraits(profileB).some(t => t.key === k);

  if (hasA("mbti:lead") && hasB("mbti:lead")) {
    presets.push({ id: "mind-mind", label: "Mind x Mind", keyA: "mbti:lead", keyB: "mbti:lead" });
  }
  if (hasA("enn:core") && hasB("enn:core")) {
    presets.push({ id: "drive-drive", label: "Drive x Drive", keyA: "enn:core", keyB: "enn:core" });
  }
  if (hasA("inst:stack") && hasB("inst:stack")) {
    presets.push({ id: "inst-inst", label: "Daily Priorities", keyA: "inst:stack", keyB: "inst:stack" });
  }
  if (hasA("sky:mercury") && hasB("sky:mercury")) {
    presets.push({ id: "talk-style", label: "How You Talk", keyA: "sky:mercury", keyB: "sky:mercury" });
  }
  if (ctx === "romantic" && hasA("sky:venus") && hasB("sky:mars")) {
    presets.push({ id: "chem", label: "Warmth & Spark", keyA: "sky:venus", keyB: "sky:mars" });
  } else if (ctx === "professional" && hasA("mbti:lead") && hasB("sky:mars")) {
    presets.push({ id: "work-drive", label: "Thinking x Execution", keyA: "mbti:lead", keyB: "sky:mars" });
  } else if (hasA("sky:sun") && hasB("mbti:lead")) {
    presets.push({ id: "cross-core", label: "Purpose x Mind", keyA: "sky:sun", keyB: "mbti:lead" });
  }
  if (hasA("sky:moon") && hasB("enn:core")) {
    presets.push({ id: "stress-care", label: "Rest x Core Motive", keyA: "sky:moon", keyB: "enn:core" });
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
        ? `{{PERSON_A}} (${cogBridge.typeA.code}) and {{PERSON_B}} (${cogBridge.typeB.code}) share ${cogBridge.sharedFunctions.slice(0, 2).map(fn => FUNCTION_META[fn].shortTag.toLowerCase()).join(" and ")}, giving you fast unspoken shorthand.`
        : `{{PERSON_A}} (${cogBridge.typeA.code}) and {{PERSON_B}} (${cogBridge.typeB.code}) approach decisions from complementary mental angles, balancing ${FUNCTION_META[cogBridge.typeA.stack[0]].shortTag.toLowerCase()} with ${FUNCTION_META[cogBridge.typeB.stack[0]].shortTag.toLowerCase()}.`)
    : "";
  const plainMindRepair = cogBridge
    ? `Under stress, {{PERSON_A}} leans on ${FUNCTION_META[cogBridge.typeA.stack[0]].shortTag.toLowerCase()} while {{PERSON_B}} leans on ${FUNCTION_META[cogBridge.typeB.stack[0]].shortTag.toLowerCase()}. Naming upfront whether you want open brainstorming or a settled decision prevents cross-talk.`
    : "";
  const ennA = profileA.ennCore ? ENNEAGRAM_CORES[profileA.ennCore] : null;
  const ennB = profileB.ennCore ? ENNEAGRAM_CORES[profileB.ennCore] : null;
  const instA = getStackOrder(profileA.instinct);
  const instB = getStackOrder(profileB.instinct);

  // Overview tailored by relationship lens + active systems
  const overview = [];
  const topSyn = synastryBundle?.synastryLinks?.[0];
  const topChiron = magiCoupleBundle?.chironLinks?.[0];

  if (context === "romantic") {
    if (hasBothSky && topSyn) {
      overview.push(
        `As romantic partners, {{PERSON_A}} and {{PERSON_B}} show strong pull right where {{PERSON_A}}'s ${profileA.items[topSyn.aNode].signName} ${profileA.items[topSyn.aNode].name} meets {{PERSON_B}}'s ${profileB.items[topSyn.bNode].signName} ${profileB.items[topSyn.bNode].name}.`
      );
    } else if (hasBothSky && topChiron) {
      overview.push(
        `As romantic partners, {{PERSON_A}} and {{PERSON_B}} carry noticeable warmth and mutual recognition centered around ${topChiron.partnerName} and Chiron.`
      );
    } else if (cogBridge) {
      overview.push(plainMindShorthand);
    } else {
      overview.push(`{{PERSON_A}} and {{PERSON_B}} bring distinct personal rhythms together in romantic life, blending what matters most to each person.`);
    }
  } else if (context === "platonic") {
    if (cogBridge) {
      overview.push(
        `As friends or close companions, ${lcFirst(plainMindShorthand)}`
      );
    } else if (hasBothSky && topSyn) {
      overview.push(
        `In friendship, {{PERSON_A}}'s ${profileA.items[topSyn.aNode].signName} ${profileA.items[topSyn.aNode].name} and {{PERSON_B}}'s ${profileB.items[topSyn.bNode].signName} ${profileB.items[topSyn.bNode].name} set an engaging shared conversational rhythm.`
      );
    } else {
      overview.push(`As friends, {{PERSON_A}} and {{PERSON_B}} trade candid perspectives that make hanging out effortless.`);
    }
  } else {
    if (cogBridge) {
      overview.push(
        `As collaborators or teammates, ${lcFirst(plainMindShorthand)} Pairing both mental habits turns brainstorms into finished deliverables.`
      );
    } else if (hasBothSky && topSyn) {
      overview.push(
        `Working side by side, {{PERSON_A}}'s ${profileA.items[topSyn.aNode].signName} ${profileA.items[topSyn.aNode].name} activates {{PERSON_B}}'s ${profileB.items[topSyn.bNode].signName} ${profileB.items[topSyn.bNode].name} around shared problem solving.`
      );
    } else {
      overview.push(`Working together, {{PERSON_A}} and {{PERSON_B}} divide ownership best when each person plays to their natural pace.`);
    }
  }

  // Second overview paragraph combining Drive & Instincts & Sky
  const parts2 = [];
  if (ennA && ennB) {
    parts2.push(`At the motivational core, {{PERSON_A}}'s ${ennA.center.toLowerCase()}-center priorities (Type ${ennA.num}) meet {{PERSON_B}}'s ${ennB.center.toLowerCase()}-center drive (Type ${ennB.num}).`);
  }
  if (instA && instB) {
    const alignedLead = instA.dom === instB.dom;
    parts2.push(
      alignedLead
        ? `Both put ${PLAIN_INSTINCT_PHRASE[instA.dom]} at the top of daily life, creating natural agreement on how time gets spent.`
        : `Day to day, {{PERSON_A}} puts ${PLAIN_INSTINCT_PHRASE[instA.dom]} first while {{PERSON_B}} leads with ${PLAIN_INSTINCT_PHRASE[instB.dom]}.`
    );
  }
  if (!parts2.length) {
    parts2.push(
      context === "professional"
        ? `Use the cross-reference explorer below to test how communication style, standards, and pace hold up under real deadlines.`
        : context === "platonic"
          ? `Use the cross-reference explorer below to see where humor comes easily and where honest translation protects long-term loyalty.`
          : `Use the cross-reference explorer below to inspect how affection, everyday habits, and stress responses interact.`
    );
  }
  overview.push(parts2.join(" "));

  // Three Core Takeaway Bento Cards
  const takeaways = [
    {
      num: "01",
      title: "Natural Shorthand",
      badge: "Where You Click",
      body: cogBridge
        ? plainMindShorthand
        : hasBothSky && topSyn
          ? `{{PERSON_A}}'s ${profileA.items[topSyn.aNode].name} and {{PERSON_B}}'s ${profileB.items[topSyn.bNode].name} connect effortlessly around ${topSyn.tag.toLowerCase()}.`
          : `Your overlapping strengths make early trust and easy conversation come naturally.`
    },
    {
      num: "02",
      title: "Key Translation Point",
      badge: "Watch Early",
      body: ennA && ennB
        ? (ennA.center === ennB.center
            ? `Sharing the ${ennA.center.toLowerCase()} center means both of you feel friction around the same stakes, so saying boundaries aloud early prevents quiet stalemate.`
            : `When stakes climb, {{PERSON_A}}'s ${ennA.center.toLowerCase()}-center urgency can look confusing next to {{PERSON_B}}'s ${ennB.center.toLowerCase()}-center instinct unless both name what they need directly.`)
        : cogBridge
          ? plainMindRepair
          : `Differences in daily pacing look intentional once both people see what the other person is optimizing for.`
    },
    {
      num: "03",
      title: context === "professional" ? "Teamwork Habit" : context === "platonic" ? "Friendship Rhythm" : "Everyday Care Habit",
      badge: contextMeta.label,
      body: buildRelationshipPlaybook(context, { ennA, ennB, instA, instB, cogBridge })
    }
  ];

  // Drive comparison card
  const driveSection = ennA && ennB
    ? {
        headline: `${profileA.ennWing || `Type ${ennA.num}`} & ${profileB.ennWing || `Type ${ennB.num}`}`,
        sharedCenter: ennA.center === ennB.center,
        paragraphs: [
          `{{PERSON_A}} protects ${lcFirst(ennA.coreDrive).replace(/\.$/, "")}, whereas {{PERSON_B}} focuses on ${lcFirst(ennB.coreDrive).replace(/\.$/, "")}.`,
          context === "professional"
            ? `In shared work, ${ennA.stressShift.charAt(0).toLowerCase() + ennA.stressShift.slice(1)} Meanwhile, for {{PERSON_B}}, ${lcFirst(ennB.stressShift)}`
            : `Under pressure, watch the two reflex gears: ${lcFirst(ennA.stressShift)} For {{PERSON_B}}, ${lcFirst(ennB.stressShift)}`
        ]
      }
    : null;

  // Instincts comparison card
  const instinctSection = instA && instB
    ? {
        headline: `${profileA.instinct} & ${profileB.instinct}`,
        alignedTop: instA.dom === instB.dom,
        sharedBlind: instA.blind === instB.blind ? instA.blind : "",
        paragraphs: [
          instA.dom === instB.dom
            ? `Both partners lead with ${INSTINCT_DRIVE_META[instA.dom].shortName.toLowerCase()}, putting immediate attention toward ${PLAIN_INSTINCT_PHRASE[instA.dom]}.`
            : `{{PERSON_A}} automatically prioritizes ${PLAIN_INSTINCT_PHRASE[instA.dom]}, while {{PERSON_B}} reaches first for ${PLAIN_INSTINCT_PHRASE[instB.dom]}, giving you built-in coverage across separate bases.`,
          instA.blind === instB.blind
            ? `Shared blind spot to calendar intentionally: ${lcFirst(INSTINCT_DRIVE_META[instA.blind].blindTell)}`
            : `Where {{PERSON_A}} tunes out ${INSTINCT_DRIVE_META[instA.blind].shortName.toLowerCase()}, {{PERSON_B}} naturally keeps tabs on it, balancing everyday life when appreciated instead of overlooked.`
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
      return `Split roles clearly along natural energy: let {{PERSON_A}} anchor ${PLAIN_INSTINCT_PHRASE[instA.dom]} and let {{PERSON_B}} drive ${PLAIN_INSTINCT_PHRASE[instB.dom]}, syncing on a brief weekly checkpoint.`;
    }
    return `Separate open idea sessions from execution meetings so neither person feels cut short during brainstorming or stalled when it is time to ship.`;
  }
  if (context === "platonic") {
    if (instA && instB && instA.blind === instB.blind) {
      return `Plan low-effort traditions explicitly: because both overlook ${INSTINCT_DRIVE_META[instA.blind].shortName.toLowerCase()} during busy months, keeping a standing hang on the calendar keeps the friendship warm.`;
    }
    return `Keep direct humor alive while remembering that the two of you recharge differently after big weeks; effortless hangouts beat forced small talk.`;
  }
  if (ennA && ennB && (ennA.num === 8 || ennB.num === 8 || ennA.num === 5 || ennB.num === 5)) {
    return `State whether a conversation needs problem-solving or simple company upfront, and protect guilt-free solo decompression time alongside unhurried shared evenings.`;
  }
  return `Check in plainly on how the week feels before friction builds silently; consistent small gestures carry twice the weight of dramatic fixes.`;
}

export function computeCrossPersonPairReading(profileA, profileB, rawKeyA, rawKeyB, rawContext = "romantic") {
  const context = normalizeContext(rawContext);
  const contextMeta = RELATIONSHIP_CONTEXTS[context];
  const traitsA = listProfileActiveTraits(profileA);
  const traitsB = listProfileActiveTraits(profileB);
  const tA = traitsA.find(t => t.key === rawKeyA) || traitsA[0];
  const tB = traitsB.find(t => t.key === rawKeyB) || traitsB[0];
  if (!tA || !tB) return null;

  const paras = [];
  let badge = `${tA.group} x ${tB.group}`;

  // Case 1: Sky x Sky (exact degree aspect geometry!)
  if (tA.key.startsWith("sky:") && tB.key.startsWith("sky:") && Number.isFinite(tA.lon) && Number.isFinite(tB.lon)) {
    const asp = getAspectFlavorPlain(tA.lon, tB.lon);
    badge = asp ? `Sky ${asp.name}` : "Distinct Sky Rhythms";
    paras.push(
      `{{PERSON_A}}'s ${tA.shortPill} meets {{PERSON_B}}'s ${tB.shortPill}. ${tA.plainSummary} ${tB.plainSummary}`
    );
    paras.push(
      asp
        ? `Across both charts, these placements ${asp.plain}. In a ${contextMeta.label.toLowerCase()} bond, {{PERSON_A}}'s ${tA.roleWord} directly wakes up {{PERSON_B}}'s ${tB.roleWord}.`
        : `Positioned outside tight geometric alignment, {{PERSON_A}}'s ${tA.roleWord} and {{PERSON_B}}'s ${tB.roleWord} give each person room to operate on independent tracks.`
    );
  } else if (tA.fnCode && tB.fnCode) {
    // Case 2: MBTI x MBTI
    badge = tA.fnCode === tB.fnCode ? "Exact Shared Habit" : "Mind Cross-Reference";
    paras.push(
      `{{PERSON_A}} brings ${FUNCTION_META[tA.fnCode].shortTag.toLowerCase()} (${PLAIN_FN_PHRASE[tA.fnCode]}), meeting {{PERSON_B}}'s habit of ${PLAIN_FN_PHRASE[tB.fnCode]}.`
    );
    paras.push(
      tA.fnCode === tB.fnCode
        ? `Because both people reach for the same mental tool here, discussions skip long preambles and settle on shared standards quickly.`
        : `Comparing these two habits in a ${contextMeta.label.toLowerCase()} setting clarifies why one person zooms in on ${tA.roleWord} while the other prioritizes ${tB.roleWord}.`
    );
  } else if (tA.ennCore && tB.ennCore) {
    // Case 3: Enneagram x Enneagram
    const cA = ENNEAGRAM_CORES[tA.ennCore];
    const cB = ENNEAGRAM_CORES[tB.ennCore];
    badge = cA.center === cB.center ? `Shared ${cA.center} Center` : `${cA.center} x ${cB.center}`;
    paras.push(
      `{{PERSON_A}} moves from ${cA.center.toLowerCase()}-center motivation (${lcFirst(cA.coreDrive).replace(/\.$/, "")}), while {{PERSON_B}} anchors on ${cB.center.toLowerCase()}-center priorities (${lcFirst(cB.coreDrive).replace(/\.$/, "")}).`
    );
    paras.push(
      cA.center === cB.center
        ? `Both carry an intuitive understanding of why these stakes feel non-negotiable, turning ${contextMeta.label.toLowerCase()} trust into solid common ground once expectations stay spoken.`
        : `Translating across ${cA.center.toLowerCase()} and ${cB.center.toLowerCase()} priorities helps both avoid misreading protective instincts as indifference.`
    );
  } else {
    // Case 4: Cross-System Pair (e.g. Sky x MBTI, MBTI x Enneagram, Sky x Instincts)
    paras.push(
      `Pairing {{PERSON_A}}'s ${tA.shortPill} with {{PERSON_B}}'s ${tB.shortPill}: ${tA.plainSummary}`
    );
    paras.push(
      `On {{PERSON_B}}'s side, ${lcFirst(tB.plainSummary)} Across a ${contextMeta.label.toLowerCase()} bond, {{PERSON_A}}'s emphasis on ${tA.roleWord} lands directly alongside {{PERSON_B}}'s ${tB.roleWord}.`
    );
  }

  const playbook =
    context === "professional"
      ? `Work tip: align upfront on what success looks like around ${tA.roleWord} versus ${tB.roleWord} before splitting execution.`
      : context === "platonic"
        ? `Friendship tip: notice when ${tA.shortPill} and ${tB.shortPill} look completely different yet care about the same loyalty underneath.`
        : `Relationship tip: appreciate how ${tA.shortPill} expresses care differently from ${tB.shortPill} without asking either person to fake the other's cadence.`;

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

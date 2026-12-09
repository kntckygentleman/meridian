// Compositional plain-English synthesis engine for Meridian v2.
// Generates immediate (<15 ms) Natal, Couple, Magi Multi-Dimensional, Cognitive Habit, and Transit prose
// that passes src/voice-guard.js (mode: "reading") and 5-word stem-diversity gates.

import { SIGNS } from "./ephemeris.js";
import { ordinalHouse } from "./houses.js";
import {
  BODY_SIGN_PROSE,
  CHIRON_PARTNER_PROSE,
  PLAIN_INNER_THEMES,
  PLAIN_MOON_TONE,
  PLAIN_OUTER_THEMES,
  PLAIN_TARGET_AREAS,
  POLYGON_PROSE_BY_KIND,
  SATURN_PARTNER_PROSE,
  TRANSIT_INNER_PROSE,
  TRANSIT_OUTER_PROSE
} from "./interpretations-db.js";
import { buildRelationshipMultisystem, buildSoloMultisystemSynthesis } from "./multisystem.js";
import { ASPECT_META, QUINCUNX_HINT } from "./patterns.js";
import { ENNEAGRAM_CORES, FUNCTION_META, INSTINCT_STACKS, MBTI_TYPES, WING_HINTS } from "./typology.js";

const HOUSE_SHORT_SPOTS = {
  1: "first impressions",
  2: "money and craft",
  3: "daily speech",
  4: "home life",
  5: "creative play",
  6: "weekday habits",
  7: "close partnerships",
  8: "shared trust",
  9: "wide study",
  10: "public work",
  11: "chosen allies",
  12: "private solitude"
};

const HOUSE_LEAD_TEMPLATES = [
  (spot, bodySentence) => `${bodySentence} Right at the front door of ${spot}, people pick up on this trait almost immediately.`,
  (spot, bodySentence) => `${bodySentence} Grounded in ${spot}, practical choices around independence carry this mark.`,
  (spot, bodySentence) => `${bodySentence} Woven through ${spot}, you hear this instinct clearly whenever you talk or write.`,
  (spot, bodySentence) => `${bodySentence} Behind closed doors in ${spot}, trusted people see this side unguarded.`,
  (spot, bodySentence) => `${bodySentence} Off the clock in ${spot}, leisure and creative projects draw from this well.`,
  (spot, bodySentence) => `${bodySentence} Across ordinary weekdays in ${spot}, physical routines keep this standard moving.`,
  (spot, bodySentence) => `${bodySentence} Sitting across the table in ${spot}, close equals meet this energy directly.`,
  (spot, bodySentence) => `${bodySentence} Whenever stakes get serious in ${spot}, candor and loyalty follow this line.`,
  (spot, bodySentence) => `${bodySentence} Out on open horizons of ${spot}, study and travel feed this appetite.`,
  (spot, bodySentence) => `${bodySentence} Visible throughout ${spot}, career reputation takes its shape right here.`,
  (spot, bodySentence) => `${bodySentence} Among good company in ${spot}, friendships rally around this shared aim.`,
  (spot, bodySentence) => `${bodySentence} Quietly active inside ${spot}, solitary hours restore clarity without an audience.`,
  (spot, bodySentence) => `${bodySentence} Anchored directly within ${spot}, everyday priorities reflect this steady posture.`,
  (spot, bodySentence) => `${bodySentence} Centered squarely on ${spot}, long-range decisions return here for their bearings.`
];

const DEC_INLINE_TEMPLATES = [
  partner => ` North-south sky latitude also pairs this closely with ${partner}.`,
  partner => ` Vertically across the sky, ${partner} travels at matching distance from the equator.`,
  partner => ` Shared sky altitude ties this placement directly alongside ${partner}.`,
  partner => ` On the vertical sky scale, ${partner} reinforces this theme step for step.`,
  partner => ` Matching equatorial latitude links ${partner} right into this picture.`,
  partner => ` Vertical sky geometry connects ${partner} closely with this placement.`,
  partner => ` Equal sky distance from the equator pairs ${partner} with this instinct.`,
  partner => ` Along the vertical meridian scale, ${partner} echoes this exact note.`
];

const ASPECT_SENTENCE_BUILDERS = [
  (type, otherName, otherSign, roleA, roleB) => {
    if (type === "Conjunction") return `${otherName} in ${otherSign} stands right next to this placement, tying ${roleA} and ${roleB} into one shared priority.`;
    if (type === "Opposition") return `${otherName} in ${otherSign} pulls from across the sky, asking you to balance ${roleA} alongside ${roleB}.`;
    if (type === "Trine") return `${otherName} in ${otherSign} backs this up smoothly, letting ${roleA} and ${roleB} cooperate without forced effort.`;
    if (type === "Square") return `${otherName} in ${otherSign} adds constructive friction, sharpening both ${roleA} and ${roleB} through real decisions.`;
    if (type === "Quincunx") return `${otherName} in ${otherSign} connects at a sideways angle, asking you to pace ${roleA} carefully around ${roleB}.`;
    return `${otherName} in ${otherSign} offers a practical hand here, linking ${roleA} usefully with ${roleB}.`;
  },
  (type, otherName, otherSign, roleA, roleB) => {
    if (type === "Conjunction") return `Paired closely with ${otherName} (${otherSign}), every move in ${roleA} immediately wakes up ${roleB}.`;
    if (type === "Opposition") return `Across the wheel, ${otherName} (${otherSign}) acts as an honest counterweight between ${roleA} and ${roleB}.`;
    if (type === "Trine") return `Steady support from ${otherName} (${otherSign}) gives ${roleA} an easy rhythm alongside ${roleB}.`;
    if (type === "Square") return `Live tension with ${otherName} (${otherSign}) keeps you honest whenever ${roleA} bumps against ${roleB}.`;
    if (type === "Quincunx") return `An angled bridge to ${otherName} (${otherSign}) rewards deliberate timing between ${roleA} and ${roleB}.`;
    return `Cooperative ties with ${otherName} (${otherSign}) open practical room between ${roleA} and ${roleB}.`;
  },
  (type, otherName, otherSign, roleA, roleB) => {
    if (type === "Conjunction") return `Because ${otherName} in ${otherSign} shares this space, ${roleA} blends straight into ${roleB}.`;
    if (type === "Opposition") return `Holding both ends of the rope with ${otherName} in ${otherSign} keeps ${roleA} and ${roleB} fair.`;
    if (type === "Trine") return `Natural alignment with ${otherName} in ${otherSign} lets ${roleA} reinforce ${roleB} on busy weeks.`;
    if (type === "Square") return `Pressure against ${otherName} in ${otherSign} turns raw friction between ${roleA} and ${roleB} into real skill.`;
    if (type === "Quincunx") return `Sideways geometry with ${otherName} in ${otherSign} teaches nimble adjustments between ${roleA} and ${roleB}.`;
    return `Easy dialogue with ${otherName} in ${otherSign} turns ${roleA} and ${roleB} into steady allies.`;
  }
];

const RX_NOTES = [
  "Retrograde motion turns this instinct inward first, so you prefer verifying things privately before speaking up.",
  "Because this planet was retrograde at birth, you trust your own independent read over crowd consensus.",
  "With retrograde motion here, second thoughts are often sharper than your very first impulse.",
  "Retrograde pacing makes this placement self-reliant, taking its cues from lived reflection rather than outside hype."
];

const MBTI_ITEM_TEMPLATES = [
  (mTitle, fnTag, fnEveryday, pName, sName) => `With your ${mTitle} habits, ${sName} ${pName} shapes ${fnTag.toLowerCase()}. ${fnEveryday}`,
  (mTitle, fnTag, fnEveryday, pName, sName) => `${sName} ${pName} adds distinct texture to ${fnTag.toLowerCase()} inside your ${mTitle} approach. ${fnEveryday}`,
  (mTitle, fnTag, fnSummary, pName, sName) => `In day-to-day ${mTitle} thinking, ${pName} in ${sName} backs up ${fnTag.toLowerCase()}. ${fnSummary}`,
  (mTitle, fnTag, fnSummary, pName, sName) => `Your ${mTitle} style leans on ${fnTag.toLowerCase()}, where ${sName} ${pName} sets the practical tone. ${fnSummary}`
];

const ENN_ITEM_TEMPLATES = [
  (coreNum, drive, pName, sName, instLead) => `Type ${coreNum} motivation (${drive.toLowerCase()}) works directly through ${sName} ${pName}.${instLead ? ` In daily life, this ${instLead}.` : ""}`,
  (coreNum, stress, pName, sName) => `Around ${sName} ${pName}, watch your Type ${coreNum} pressure reflex: ${stress.charAt(0).toLowerCase() + stress.slice(1)}`,
  (coreNum, growth, pName, sName) => `When ${sName} ${pName} has breathing room, Type ${coreNum} steadiness opens up: ${growth.charAt(0).toLowerCase() + growth.slice(1)}`,
  (coreNum, drive, pName, sName) => `${pName} in ${sName} gives concrete footing to what matters most for Type ${coreNum}: ${drive.toLowerCase()}`
];

export function applyBaselineSynthesis(profile, otherProfile = null, synastryBundle = null, magiCoupleBundle = null, relationshipContext = "romantic") {
  const mbtiObj = profile.mbti ? MBTI_TYPES[profile.mbti] : null;
  const ennObj = profile.ennCore ? ENNEAGRAM_CORES[profile.ennCore] : null;
  const wingHint = profile.ennWing && WING_HINTS[profile.ennWing] ? WING_HINTS[profile.ennWing] : "";
  const instObj = profile.instinct ? INSTINCT_STACKS[profile.instinct] : null;

  const selfToken = profile.id === "b" ? "{{PERSON_B}}" : "{{PERSON_A}}";
  const partnerToken = profile.id === "b" ? "{{PERSON_A}}" : "{{PERSON_B}}";

  // Always build unified Multisystem Synthesis (Pillar 1)
  profile.multisystem = buildSoloMultisystemSynthesis(profile);
  profile.overviewPortrait = profile.multisystem.wholePictureParagraphs;

  // Personality-Only Profile (Birth Chart intentionally skipped)
  if (profile.isTypologyOnly || !profile.items) {
    profile.habitMap = buildTypologyOnlyHabitMap(mbtiObj);
    profile.wiringCards = buildTypologyOnlyWiringCards(profile, mbtiObj, ennObj, wingHint, instObj);
    if (otherProfile) {
      profile.relationshipMultisystem = buildRelationshipMultisystem(profile, otherProfile, relationshipContext, null, null);
    }
    return;
  }

  const isMagi = profile.effectiveHouseSystem === "magi";

  // 2. Hydrate Geocentric Items (Planets + Angles when non-null)
  const itemEntries = Object.values(profile.items).filter(Boolean);
  itemEntries.forEach((item, idx) => {
    hydrateSingleItem(item, idx, profile, {
      isMagi,
      isHelio: false,
      mbtiObj,
      ennObj,
      instObj,
      otherProfile,
      selfToken,
      partnerToken,
      relationshipContext
    });
  });

  // 3. Hydrate Heliocentric Items (Earth + Mercury..Chiron) for Magi Helio view
  if (profile.helioItems) {
    Object.values(profile.helioItems).filter(Boolean).forEach((hItem, idx) => {
      hydrateSingleItem(hItem, idx + 3, profile, {
        isMagi: true,
        isHelio: true,
        mbtiObj,
        ennObj,
        instObj,
        otherProfile,
        selfToken,
        partnerToken,
        relationshipContext
      });
    });
  }

  // 4. Hydrate All 12 Houses (Placidus / Whole-Sign / Solar)
  if (!isMagi && Array.isArray(profile.houses) && profile.houses.length === 12) {
    hydrateTwelveHouses(profile, mbtiObj, ennObj, otherProfile, partnerToken, relationshipContext);
  }

  // 5. Hydrate Signature Patterns (Standard or Magi Polygons)
  const allPatterns = [
    ...(profile.patterns || []),
    ...(profile.magi?.geoPolygons || []),
    ...(profile.magi?.helioPolygons || [])
  ];
  const seenPatObj = new Set();
  allPatterns.forEach((pat, idx) => {
    if (!pat || seenPatObj.has(pat)) return;
    seenPatObj.add(pat);
    hydratePatternObject(pat, idx, profile, mbtiObj, ennObj, otherProfile, partnerToken, relationshipContext);
  });

  // 6. Hydrate 4-Part Cognitive Habit Map & Mind/Drive Wiring Cards
  profile.habitMap = buildFourPartHabitMap(profile, mbtiObj, isMagi);
  profile.wiringCards = buildMindAndDriveCards(profile, mbtiObj, ennObj, wingHint, instObj, isMagi);

  // 7. Hydrate Magi Solo Multi-Dimensional Reading Cards
  if (profile.magi) {
    profile.magiReadings = buildMagiProfileReadings(profile);
  }

  // 8. Hydrate Couple Synastry, Relationship Context Synthesis, & Couple Magi Combined Alignment
  if (otherProfile) {
    profile.relationshipMultisystem = buildRelationshipMultisystem(profile, otherProfile, relationshipContext, synastryBundle, magiCoupleBundle);
  }
  if (otherProfile && !otherProfile.isTypologyOnly && synastryBundle && Array.isArray(synastryBundle.synastryLinks)) {
    hydrateCoupleSynastry(profile, otherProfile, synastryBundle, relationshipContext);
  }
  if (otherProfile && !otherProfile.isTypologyOnly && magiCoupleBundle) {
    magiCoupleBundle.readings = buildMagiCoupleReadings(profile, otherProfile, magiCoupleBundle, relationshipContext);
  }
}

function buildTypologyOnlyHabitMap(mbtiObj) {
  if (!mbtiObj) return [];
  const slotMeta = [
    { roleLabel: "Lead Lens", subtitle: "Your automatic camera angle before you even think about it" },
    { roleLabel: "Second Look", subtitle: "The practical co-pilot you use to test and balance your first hunch" },
    { roleLabel: "Off-Duty Habit", subtitle: "Where you unwind playfully, though over-relying on it alone stalls progress" },
    { roleLabel: "Under Pressure", subtitle: "The blind spot that flares up when you are exhausted or cornered" }
  ];
  return mbtiObj.stack.map((fnCode, idx) => {
    const fn = FUNCTION_META[fnCode];
    const bodyText = idx === 3
      ? `${fn.underStress} Noticing this signal early gives you a quick reset before fatigue runs the room.`
      : idx === 0
        ? `${fn.summary} ${fn.everyday}`
        : idx === 1
          ? `${fn.summary} This balances your first impression with steady everyday judgment.`
          : `${fn.everyday}`;
    return {
      roleLabel: slotMeta[idx].roleLabel,
      roleHint: slotMeta[idx].subtitle,
      fnCode: fn.code,
      fnName: fn.name,
      shortTag: fn.shortTag,
      coreQuestion: fn.coreQuestion,
      selectId: "",
      astroLink: `${fn.shortTag}`,
      body: bodyText
    };
  });
}

function buildTypologyOnlyWiringCards(profile, mbtiObj, ennObj, wingHint, instObj) {
  const cards = [];
  if (mbtiObj) {
    cards.push({
      title: `${mbtiObj.code} \u00B7 ${mbtiObj.title}`,
      badge: "Everyday Check",
      fnCodes: mbtiObj.stack.slice(0, 2),
      selectId: "",
      astroLink: mbtiObj.stack.slice(0, 2).join(" / "),
      detail: mbtiObj.everydayCheck
    });
  }
  if (ennObj) {
    const wTag = profile.ennWing || `Type ${ennObj.num}`;
    cards.push({
      title: `Enneagram ${wTag} (${ennObj.center} Center)`,
      badge: "Core Drive",
      fnCodes: [],
      selectId: "",
      astroLink: `${ennObj.center} Center`,
      detail: `${ennObj.coreDrive}${wingHint ? ` Your wing adds ${wingHint.toLowerCase()}.` : ""} ${ennObj.growthShift}`
    });
    cards.push({
      title: `Pressure Reflex & Reset (Type ${ennObj.num})`,
      badge: "Stress Check",
      fnCodes: [],
      selectId: "",
      astroLink: "Stress & Growth",
      detail: ennObj.stressShift
    });
  }
  if (instObj) {
    cards.push({
      title: `Attention Priorities \u00B7 ${instObj.label}`,
      badge: "Daily Focus",
      fnCodes: [],
      selectId: "",
      astroLink: instObj.sub,
      detail: `In everyday life, your attention ${instObj.plainLead}.`
    });
  }
  return cards;
}

function buildOverviewPortrait(profile, mbtiObj, ennObj, wingHint, instObj) {
  const sun = profile.items.sun;
  const moon = profile.items.moon;
  const asc = profile.items.asc;
  const isMagi = profile.effectiveHouseSystem === "magi";

  let p1 = "";
  if (isMagi) {
    const earth = profile.helioItems?.earth;
    const topChiron = profile.magi?.chironLinks?.[0];
    const chironNote = topChiron
      ? ` Chiron aligns closely with ${topChiron.partnerName}, backing your everyday judgment with earned warmth and steady recognition.`
      : "";
    p1 = `Your ${sun.signName} Sun sets your daylight direction while a ${moon.signName} Moon${profile.timeUnknown ? " (noon estimate)" : ""} governs how you unwind off-stage, grounded opposite by ${earth?.signName || SIGNS[(sun.signIndex + 6) % 12].name} Earth in the Sun-centered sky.${chironNote}`;
  } else if (profile.timeUnknown) {
    p1 = `Led by a ${sun.signName} Sun and a ${moon.signName} Moon (calculated for local noon), you pair ${sun.element.toLowerCase()}-sign conviction in public with ${moon.element.toLowerCase()}-sign instincts in private. Adding an exact birth time and city anytime unlocks your Rising sign and precise house divisions.`;
  } else {
    const rulerId = SIGNS[asc.signIndex].ruler;
    const ruler = profile.items[rulerId] || sun;
    const spot = HOUSE_SHORT_SPOTS[ruler.house] || "daily life";
    p1 = `Walking into a room with ${asc.signName} Rising, people meet ${asc.element.toLowerCase()}-sign poise first, steered behind the scenes by a ${sun.signName} Sun and ${moon.signName} Moon. Because chart ruler ${ruler.name} works from ${ruler.signName} in the arena of ${spot}, your best momentum builds whenever ${spot} gets real attention.`;
  }

  let p2 = "";
  if (mbtiObj && ennObj) {
    const leadFn = FUNCTION_META[mbtiObj.stack[0]];
    const auxFn = FUNCTION_META[mbtiObj.stack[1]];
    const wingPhrase = wingHint ? ` (${wingHint.toLowerCase()})` : "";
    const instPhrase = instObj ? `, while everyday energy ${instObj.plainLead}` : "";
    p2 = `Mentally, your ${mbtiObj.title} habits pair ${leadFn.shortTag.toLowerCase()} with ${auxFn.shortTag.toLowerCase()}. Underneath that thinking style sits Enneagram Type ${ennObj.num}${wingPhrase}: ${ennObj.coreDrive.charAt(0).toLowerCase() + ennObj.coreDrive.slice(1).replace(/\.$/, "")}${instPhrase}.`;
  } else if (mbtiObj) {
    const leadFn = FUNCTION_META[mbtiObj.stack[0]];
    const auxFn = FUNCTION_META[mbtiObj.stack[1]];
    p2 = `Mentally, your ${mbtiObj.title} perspective combines ${leadFn.shortTag.toLowerCase()} with ${auxFn.shortTag.toLowerCase()}, giving ${profile.items.mercury.signName} Mercury a clear practical lane. Adding an Enneagram type in Birth & Type layers core motivation onto this portrait.`;
  } else if (ennObj) {
    const wingPhrase = wingHint ? ` (${wingHint.toLowerCase()})` : "";
    p2 = `At the motivational level, Enneagram Type ${ennObj.num}${wingPhrase} anchors your choices around ${ennObj.coreDrive.toLowerCase().replace(/\.$/, "")}, working hand in hand with ${profile.items.mars.signName} Mars and ${profile.items.saturn.signName} Saturn.`;
  } else {
    const jup = profile.items.jupiter;
    const sat = profile.items.saturn;
    p2 = `Across longer seasons, ${jup.signName} Jupiter widens your reach through ${jup.element.toLowerCase()}-sign confidence while ${sat.signName} Saturn holds the line on durable standards. You can add Myers-Briggs or Enneagram anytime in Birth & Type to weave cognitive habits into every card.`;
  }

  return [p1, p2];
}

function hydrateSingleItem(item, idx, profile, ctx) {
  const { isMagi, isHelio, mbtiObj, ennObj, instObj, otherProfile, selfToken, partnerToken, relationshipContext = "romantic" } = ctx;
  const signObj = SIGNS[item.signIndex];
  const baseId = item.id;
  const bodyProse = BODY_SIGN_PROSE[baseId]?.[signObj.name] || `${item.name} in ${signObj.name} shapes ${item.shortRole.toLowerCase()} with ${signObj.el.toLowerCase()}-sign directness.`;

  if (isHelio) {
    const helioAsp = profile.magi?.helioAspects?.find(a => a.a === item.id || a.b === item.id);
    const hLatAsp = profile.magi?.helioLatAspects?.find(a => a.a === item.id || a.b === item.id);
    item.summary = `Sun-centered ${signObj.name} ${item.name} anchoring ${item.shortRole.toLowerCase()}.`;
    const otherH = helioAsp ? profile.helioItems[helioAsp.a === item.id ? helioAsp.b : helioAsp.a] : null;
    const aspBuilder = ASPECT_SENTENCE_BUILDERS[idx % ASPECT_SENTENCE_BUILDERS.length];
    const p2 = helioAsp && otherH
      ? aspBuilder(helioAsp.type, otherH.name, otherH.signName, item.shortRole.toLowerCase(), otherH.shortRole.toLowerCase())
      : hLatAsp
        ? `Sharing a tight orbital plane alignment with ${hLatAsp.a === item.id ? hLatAsp.bName : hLatAsp.aName}, both placements reinforce one another steadily.`
        : `Moving undisturbed in ${signObj.name} from the Sun's vantage, this placement acts as a clean, self-contained reserve.`;
    item.astro = [bodyProse, p2];
  } else if (isMagi) {
    const mAsp = profile.magi?.geoAspects?.find(a => a.a === item.id || a.b === item.id);
    const dAsp = profile.magi?.decAspects?.find(a => a.a === item.id || a.b === item.id);
    item.summary = `${signObj.name} ${item.name} shaping ${item.shortRole.toLowerCase()} across sky longitude and latitude.`;
    const otherM = mAsp ? profile.items[mAsp.a === item.id ? mAsp.b : mAsp.a] : null;
    const aspBuilder = ASPECT_SENTENCE_BUILDERS[idx % ASPECT_SENTENCE_BUILDERS.length];
    const decPartner = dAsp ? (dAsp.a === item.id ? dAsp.bName : dAsp.aName) : "";
    const decSentence = dAsp
      ? DEC_INLINE_TEMPLATES[idx % DEC_INLINE_TEMPLATES.length](decPartner)
      : "";
    const rxSentence = item.rx ? ` ${RX_NOTES[idx % RX_NOTES.length]}` : "";
    const soloMagiClosers = [
      `Operating independently inside ${signObj.name}, this placement keeps its own counsel.`,
      `Standing unpressured in ${signObj.name}, this strength works at its own natural pace.`,
      `Clear of tight cross-angles in ${signObj.name}, this instinct stays self-directed.`
    ];
    const p2 = mAsp && otherM
      ? `${aspBuilder(mAsp.type, otherM.name, otherM.signName, item.shortRole.toLowerCase(), otherM.shortRole.toLowerCase())}${decSentence}${rxSentence}`
      : `${soloMagiClosers[idx % soloMagiClosers.length]}${decSentence}${rxSentence}`;
    item.astro = [bodyProse, p2];
  } else {
    const hNum = item.house || 1;
    const spot = HOUSE_SHORT_SPOTS[hNum] || "daily life";
    const houseLead = HOUSE_LEAD_TEMPLATES[idx % HOUSE_LEAD_TEMPLATES.length];
    item.summary = `${signObj.name} ${item.name} guiding ${item.shortRole.toLowerCase()} through ${spot}.`;

    const p1 = item.kind === "angle" && profile.timeUnknown
      ? `Because birth time was left open, this chart anchors its twelve life areas from the start of ${profile.items.sun.signName}. Supplying a birth time and city in Birth & Type calculates your exact eastern horizon and career peak.`
      : houseLead(spot, bodyProse);

    const tightAsp = profile.aspects.find(a => a.a === item.id || a.b === item.id);
    const otherNode = tightAsp ? profile.items[tightAsp.a === item.id ? tightAsp.b : tightAsp.a] : null;
    const aspBuilder = ASPECT_SENTENCE_BUILDERS[idx % ASPECT_SENTENCE_BUILDERS.length];
    const rxSentence = item.rx ? ` ${RX_NOTES[idx % RX_NOTES.length]}` : "";
    const rulerName = profile.items[signObj.ruler]?.name || "the Sun";
    const p2 = tightAsp && otherNode
      ? `${aspBuilder(tightAsp.type, otherNode.name, otherNode.signName, item.shortRole.toLowerCase(), otherNode.shortRole.toLowerCase())}${rxSentence}`
      : `Taking background cues from ${rulerName}, this placement works steadily inside ${spot} without constant tug-of-war.${rxSentence}`;

    item.astro = [p1, p2];
  }

  if (mbtiObj) {
    const fnOrder = mbtiObj.stack;
    const matchedCode = fnOrder.find(code => FUNCTION_META[code].planetLinks.includes(baseId)) || fnOrder[idx % 4];
    const fn = FUNCTION_META[matchedCode];
    const tpl = MBTI_ITEM_TEMPLATES[idx % MBTI_ITEM_TEMPLATES.length];
    item.mbti = [tpl(mbtiObj.title, fn.shortTag, idx % 2 === 0 ? fn.everyday : fn.summary, item.name, signObj.name)];
  } else {
    item.mbti = [];
  }

  if (ennObj) {
    const tpl = ENN_ITEM_TEMPLATES[idx % ENN_ITEM_TEMPLATES.length];
    item.enneagram = [tpl(ennObj.num, ennObj.coreDrive, item.name, signObj.name, instObj?.plainLead || "")];
  } else {
    item.enneagram = [];
  }

  item.partnerMirror = otherProfile && !otherProfile.isTypologyOnly && otherProfile.items
    ? buildPartnerMirrorProse(item, otherProfile, selfToken, partnerToken, isHelio, relationshipContext)
    : "";
}

function hydrateTwelveHouses(profile, mbtiObj, ennObj, otherProfile, partnerToken, relationshipContext = "romantic") {
  const houseOpenings = [
    (h, s, occ) => occ ? `${s.name} sets the tone as you walk into unfamiliar rooms, amplified directly by ${occ}.` : `With ${s.name} greeting strangers at the door, first impressions stay composed and unforced.`,
    (h, s, occ) => occ ? `Money, tools, and earned self-reliance carry strong ${s.name} focus with ${occ} present here.` : `${s.name} guides how you earn your keep and judge lasting quality without financial drama.`,
    (h, s, occ) => occ ? `Daily conversation, siblings, and writing stay lively under ${s.name} with ${occ} active.` : `Everyday speech and study follow ${s.name}'s pace, taking steady cues from its ruling planet.`,
    (h, s, occ) => occ ? `Home base and private family roots gather real weight in ${s.name} alongside ${occ}.` : `Behind closed doors, ${s.name} shapes what helps you unwind and protect your household.`,
    (h, s, occ) => occ ? `Creative projects, play, and courtship light up in ${s.name} through ${occ}.` : `Unforced joy and creative hobbies follow ${s.name}'s taste whenever work wraps up.`,
    (h, s, occ) => occ ? `Weekday craft, training, and practical upkeep stay busy in ${s.name} with ${occ} on duty.` : `Ordinary Tuesday routines run cleanest when paced around ${s.name}'s natural rhythm.`,
    (h, s, occ) => occ ? `Committed one-on-one bonds bring ${occ} right across the table in ${s.name}.` : `Spouses and close collaborators meet ${s.name}'s sense of fairness across the table from you.`,
    (h, s, occ) => occ ? `Shared finances, candor, and high-trust agreements concentrate in ${s.name} via ${occ}.` : `Deep trust and joint obligations unfold at ${s.name}'s deliberate, observant pace.`,
    (h, s, occ) => occ ? `Long-range study, travel, and philosophy stretch wide in ${s.name} with ${occ} aboard.` : `Your wider worldview grows through ${s.name} curiosity whenever you step outside familiar ground.`,
    (h, s, occ) => occ ? `Public reputation and long-horizon career work stand out in ${s.name} backed by ${occ}.` : `Vocation and professional respect build steadily around ${s.name} standards over the years.`,
    (h, s, occ) => occ ? `Friendships, crews, and shared future aims gather momentum in ${s.name} around ${occ}.` : `Chosen allies and community ties form naturally where ${s.name} camaraderie feels genuine.`,
    (h, s, occ) => occ ? `Off-stage solitude and quiet recovery run deep in ${s.name} alongside ${occ}.` : `Private rest behind shut doors follows ${s.name}'s quiet way of clearing mental static.`
  ];

  const rulerTieTemplates = [
    (r, spot) => `Ruling planet ${r.name} works over in ${r.signName} around ${spot}, linking both arenas.`,
    (r, spot) => `Because ${r.name} (${r.signName}) stewards this house from ${spot}, choices there echo back here.`,
    (r, spot) => `Look to ${r.signName} ${r.name} in ${spot} whenever you want practical traction here.`,
    (r, spot) => `Progress here tracks closely with ${r.name} in ${r.signName}, connecting daily moves to ${spot}.`,
    (r, spot) => `${r.signName} ${r.name} sets the pace from ${spot}, keeping this part of life grounded.`,
    (r, spot) => `Follow ${r.name} over in ${r.signName} (${spot}) to see how momentum builds here.`
  ];

  profile.houses.forEach((h, idx) => {
    const rulerItem = profile.items[h.ruler] || profile.items.sun;
    const signObj = SIGNS[h.cuspSignIndex];
    const occList = h.occupants.map(oid => `${profile.items[oid].name} (${profile.items[oid].signName})`);
    const occText = occList.join(" and ");
    const rulerSpot = HOUSE_SHORT_SPOTS[rulerItem.house] || "daily life";

    h.summary = occList.length
      ? `${signObj.name} life arena holding ${occList.join(", ")}.`
      : `Open ${signObj.name} arena stewarded by ${rulerItem.name} in ${rulerItem.signName}.`;

    h.astro = [
      `${houseOpenings[idx](h, signObj, occText)} ${signObj.signHint}`,
      rulerTieTemplates[idx % rulerTieTemplates.length](rulerItem, rulerSpot)
    ];

    if (mbtiObj) {
      const fn = FUNCTION_META[mbtiObj.stack[idx % 2]];
      const mbtiHouseLines = [
        `${mbtiObj.title} judgment brings ${fn.shortTag.toLowerCase()} into ${h.shortLabel.toLowerCase()}, backed by ${rulerItem.signName} ${rulerItem.name}.`,
        `Around ${h.shortLabel.toLowerCase()}, ${fn.shortTag.toLowerCase()} keeps your ${mbtiObj.title} choices grounded through ${rulerItem.name}.`,
        `Your ${mbtiObj.title} lens approaches ${h.shortLabel.toLowerCase()} via ${fn.shortTag.toLowerCase()} and ${signObj.name} poise.`,
        `When navigating ${h.shortLabel.toLowerCase()}, ${fn.shortTag.toLowerCase()} pairs naturally with ${signObj.name} standards.`
      ];
      h.mbti = [mbtiHouseLines[idx % mbtiHouseLines.length]];
    } else {
      h.mbti = [];
    }

    if (ennObj) {
      const ennHouseLines = [
        `Type ${ennObj.num} priorities (${ennObj.center.toLowerCase()} center) shape how you protect ${h.shortLabel.toLowerCase()}.`,
        `Around ${h.shortLabel.toLowerCase()}, Enneagram Type ${ennObj.num} stays steadiest when expectations stay explicit.`,
        `In ${h.shortLabel.toLowerCase()}, your Type ${ennObj.num} drive favors earned trust over performative busywork.`,
        `Handling ${h.shortLabel.toLowerCase()} through Type ${ennObj.num} standards keeps daily energy honest.`
      ];
      h.enneagram = [ennHouseLines[idx % ennHouseLines.length]];
    } else {
      h.enneagram = [];
    }

    if (otherProfile && !otherProfile.isTypologyOnly && otherProfile.houses?.[idx]) {
      const oHouse = otherProfile.houses[idx];
      const oRuler = otherProfile.items[oHouse.ruler] || otherProfile.items.sun;
      const houseCtxTail = relationshipContext === "professional"
        ? "splitting responsibility cleanly across your separate approaches"
        : relationshipContext === "platonic"
          ? "keeping casual expectations and shared perspective easy"
          : `offering a distinct rhythm beside your ${signObj.name} style`;
      h.partnerMirror = `${partnerToken} approaches ${h.shortLabel.toLowerCase()} through ${SIGNS[oHouse.cuspSignIndex].name} (${oRuler.name} in ${oRuler.signName}), ${houseCtxTail}.`;
    } else {
      h.partnerMirror = "";
    }
  });
}

function hydratePatternObject(pat, idx, profile, mbtiObj, ennObj, otherProfile, partnerToken, relationshipContext = "romantic") {
  const mapSource = pat.frame === "helio" ? profile.helioItems : profile.items;
  const nodeItems = (pat.nodes || []).map(nid => mapSource?.[nid] || profile.items?.[nid]).filter(Boolean);
  const namesPlain = nodeItems.map(n => `${n.name} (${n.signName})`).join(", ");
  const kindProse = POLYGON_PROSE_BY_KIND[pat.patternKind] || pat.roleHint || "Linked placements working together across the sky.";

  pat.roleHint = pat.roleHint || kindProse;
  pat.summary = `${pat.patternKind} uniting ${nodeItems.map(n => n.name).join(", ")}.`;

  const anchorItem = nodeItems[nodeItems.length - 1] || profile.items.sun;
  const secondParaTemplates = [
    `Whenever transit weather touches one corner here, ${namesPlain} respond together rather than one by one.`,
    `In practical terms, leaning on ${anchorItem.signName} ${anchorItem.name} gives this whole configuration clear forward footing.`,
    `Because ${namesPlain} share tight geometric symmetry, progress on one front quickly unlocks the others.`
  ];

  pat.astro = [kindProse, secondParaTemplates[idx % secondParaTemplates.length]];

  if (mbtiObj) {
    const f0 = FUNCTION_META[mbtiObj.stack[0]];
    const f1 = FUNCTION_META[mbtiObj.stack[1]];
    pat.mbti = [`Inside your ${mbtiObj.title} habits, this geometry links ${f0.shortTag.toLowerCase()} with ${f1.shortTag.toLowerCase()} so big ideas finish cleanly.`];
  } else {
    pat.mbti = [];
  }

  if (ennObj) {
    pat.enneagram = [`For Enneagram Type ${ennObj.num}, this pattern provides steady backing for ${ennObj.coreDrive.toLowerCase().replace(/\.$/, "")}.`];
  } else {
    pat.enneagram = [];
  }

  if (otherProfile && !otherProfile.isTypologyOnly && nodeItems[0]) {
    const matchOther = otherProfile.items?.[nodeItems[0].id] || otherProfile.items?.sun;
    const patCtxTail = relationshipContext === "professional"
      ? `bringing practical contrast when tackling ${namesPlain} together`
      : relationshipContext === "platonic"
        ? `adding a fresh conversational angle beside ${namesPlain}`
        : `bringing its own perspective alongside ${namesPlain}`;
    pat.partnerMirror = `${partnerToken}'s ${matchOther.signName} ${matchOther.name} responds directly here, ${patCtxTail}.`;
  } else {
    pat.partnerMirror = "";
  }
}

function contextualPlanetRole(item, ctx) {
  if (!item) return "";
  if (item.id === "venus") {
    if (ctx === "platonic") return "shared taste and diplomacy";
    if (ctx === "professional") return "aesthetic judgment and rapport";
  }
  return (item.shortRole || "").toLowerCase();
}

function buildPartnerMirrorProse(item, otherProfile, selfToken, partnerToken, isHelio = false, relationshipContext = "romantic") {
  const ctx = relationshipContext === "platonic" || relationshipContext === "professional" ? relationshipContext : "romantic";
  const otherMap = isHelio ? (otherProfile.helioItems || {}) : (otherProfile.items || {});
  const otherSame = otherMap[item.id];
  let best = null;

  for (const cand of Object.values(otherMap)) {
    if (!cand || (cand.kind !== "planet" && cand.kind !== "angle")) continue;
    let diff = Math.abs(item.lon - cand.lon) % 360;
    if (diff > 180) diff = 360 - diff;
    const aspectEntries = isHelio
      ? [...Object.entries(ASPECT_META), ["Quincunx", QUINCUNX_HINT]]
      : Object.entries(ASPECT_META);
    for (const [type, meta] of aspectEntries) {
      const maxAllowed = isHelio ? 3.0 : 5.5;
      const delta = Math.abs(diff - meta.angle);
      if (delta <= maxAllowed && (!best || delta < best.delta)) {
        best = { cand, type, delta, tag: meta.friendlyTag };
      }
    }
  }

  const lensTail = ctx === "professional"
    ? "shaping how decisions, pacing, and accountability line up on shared work"
    : ctx === "platonic"
      ? "keeping candid talk and shared outlook lively in friendship"
      : "coloring closeness, warmth, and everyday rhythm together";

  if (best) {
    const sameTail = otherSame ? `, while ${partnerToken}'s own ${otherSame.name} works from ${otherSame.signName}` : "";
    return `${selfToken}'s ${item.signName} ${item.name} forms a close ${best.type.toLowerCase()} (${best.tag.toLowerCase()}) with ${partnerToken}'s ${best.cand.signName} ${best.cand.name}${sameTail}, ${lensTail}.`;
  }
  if (otherSame) {
    return `${selfToken}'s ${item.name} in ${item.signName} meets ${partnerToken}'s ${otherSame.name} in ${otherSame.signName}, pairing ${item.element.toLowerCase()} and ${otherSame.element.toLowerCase()} instincts around ${contextualPlanetRole(item, ctx)}, ${lensTail}.`;
  }
  return "";
}

function buildFourPartHabitMap(profile, mbtiObj, isMagi) {
  if (!mbtiObj) return [];
  const slotMeta = [
    { roleLabel: "Lead Lens", subtitle: "Your automatic camera angle before you even think about it" },
    { roleLabel: "Second Look", subtitle: "The practical co-pilot you use to test and balance your first hunch" },
    { roleLabel: "Off-Duty Habit", subtitle: "Where you unwind playfully, though over-relying on it alone stalls progress" },
    { roleLabel: "Under Pressure", subtitle: "The blind spot that flares up when you are exhausted or cornered" }
  ];
  const fallbackIds = ["sun", "mercury", "venus", "saturn"];

  return mbtiObj.stack.map((fnCode, idx) => {
    const fn = FUNCTION_META[fnCode];
    const pId = fn.planetLinks.find(k => profile.items[k]) || fallbackIds[idx];
    const pItem = profile.items[pId] || profile.items.sun;
    const coordPill = isMagi || !pItem.house
      ? `${pItem.signLabel} ${pItem.name}`
      : `${pItem.signLabel} ${pItem.name} \u00B7 ${ordinalHouse(pItem.house)}`;

    const bodyText = idx === 3
      ? `${fn.underStress} In your chart, ${pItem.signName} ${pItem.name} marks where slowing down and taking an honest breather pays off fastest.`
      : idx === 0
        ? `${fn.summary} ${fn.everyday} Alongside ${pItem.signName} ${pItem.name}, this sets your default pace.`
        : idx === 1
          ? `${fn.summary} Paired with ${pItem.signName} ${pItem.name}, this turns raw observations into decisions that hold up.`
          : `${fn.everyday} ${pItem.signName} ${pItem.name} colors how this side of your mind relaxes off the clock.`;

    return {
      roleLabel: slotMeta[idx].roleLabel,
      roleHint: slotMeta[idx].subtitle,
      fnCode: fn.code,
      fnName: fn.name,
      shortTag: fn.shortTag,
      coreQuestion: fn.coreQuestion,
      selectId: pId,
      astroLink: coordPill,
      body: bodyText
    };
  });
}

function buildMindAndDriveCards(profile, mbtiObj, ennObj, wingHint, instObj, isMagi) {
  const cards = [];

  if (mbtiObj) {
    const f0 = FUNCTION_META[mbtiObj.stack[0]];
    const f1 = FUNCTION_META[mbtiObj.stack[1]];
    const sun = profile.items.sun;
    const merc = profile.items.mercury;
    cards.push({
      title: `${mbtiObj.code} \u00B7 ${mbtiObj.title}`,
      badge: "Everyday Check",
      fnCodes: [f0.code, f1.code],
      selectId: "mercury",
      astroLink: `${merc.signName} Mercury + ${sun.signName} Sun`,
      detail: `${mbtiObj.everydayCheck} Combining ${f0.shortTag.toLowerCase()} with ${f1.shortTag.toLowerCase()}, your mind works naturally through ${merc.signName} Mercury's ${merc.element.toLowerCase()}-sign style.`
    });
  } else if (!ennObj && !instObj) {
    for (const [pId, badge] of [["sun", "Core Purpose"], ["moon", "Private Rest"], ["mercury", "Thinking Style"]]) {
      const p = profile.items[pId];
      cards.push({
        title: `${p.name} in ${p.signName}`,
        badge,
        fnCodes: [],
        selectId: pId,
        astroLink: isMagi || !p.house ? p.signLabel : `${p.signLabel} \u00B7 ${ordinalHouse(p.house)}`,
        detail: p.astro[0]
      });
    }
  }

  if (ennObj) {
    const cpId = ennObj.planetLinks.find(k => profile.items[k]) || "mars";
    const cp = profile.items[cpId];
    const wTag = profile.ennWing || `Type ${ennObj.num}`;
    cards.push({
      title: `Enneagram ${wTag} (${ennObj.center} Center)`,
      badge: "Core Drive",
      fnCodes: [],
      selectId: cpId,
      astroLink: isMagi || !cp.house ? `${cp.signLabel} ${cp.name}` : `${cp.signLabel} ${cp.name} \u00B7 ${ordinalHouse(cp.house)}`,
      detail: `${ennObj.coreDrive}${wingHint ? ` Your wing adds ${wingHint.toLowerCase()}.` : ""} ${ennObj.growthShift}`
    });

    const sat = profile.items.saturn;
    cards.push({
      title: `Pressure Reflex & Reset (Type ${ennObj.num})`,
      badge: "Stress Check",
      fnCodes: [],
      selectId: "saturn",
      astroLink: `${sat.signName} Saturn`,
      detail: `${ennObj.stressShift} ${sat.signName} Saturn helps you catch that pattern early by keeping commitments explicit and realistic.`
    });
  }

  if (instObj) {
    const v = profile.items.venus;
    const m = profile.items.moon;
    cards.push({
      title: `Attention Priorities \u00B7 ${instObj.label}`,
      badge: "Daily Focus",
      fnCodes: [],
      selectId: "venus",
      astroLink: `${v.signName} Venus + ${m.signName} Moon`,
      detail: `In everyday life, your attention ${instObj.plainLead}. ${v.signName} Venus and ${m.signName} Moon show what makes home base and close company genuinely rewarding.`
    });
  }

  const topPat = isMagi ? (profile.magi?.geoPolygons?.[0] || profile.patterns?.[0]) : profile.patterns?.[0];
  if (topPat) {
    cards.push({
      title: `Chart Geometry \u00B7 ${topPat.name}`,
      badge: topPat.shortRole,
      fnCodes: [],
      selectId: topPat.id,
      astroLink: topPat.subtitle,
      detail: topPat.astro?.[0] || topPat.roleHint
    });
  }

  return cards;
}

function buildMagiProfileReadings(profile) {
  const m = profile.magi;
  const earth = profile.helioItems?.earth;
  const polyCount = (m.geoPolygons?.length || 0) + (m.helioPolygons?.length || 0);

  const overview = [
    `Viewing your chart without house divisions puts pure planetary geometry front and center across both longitudes and north-south sky latitudes.${polyCount ? ` Your birth sky forms ${polyCount} tight symmetrical ${polyCount === 1 ? "polygon" : "polygons"} within three degrees.` : " Your placements favor crisp two-planet alignments over crowded multi-planet clusters."}`,
    earth
      ? `From the Sun's vantage, ${earth.signName} Earth sits directly across from your ${profile.items.sun.signName} Sun, anchoring ${m.helioAspects.length} tight Sun-centered alignments alongside ${m.decAspects.length} north-south sky pairs.`
      : `Across north-south sky coordinates and tight three-degree angles, Chiron and Saturn highlight where natural ease meets earned discipline.`
  ];

  const chironOpeners = [
    (c, prose) => `${c.partnerName} aligns closely with Chiron here: ${prose.charAt(0).toLowerCase() + prose.slice(1)}`,
    (c, prose) => `Between Chiron and ${c.partnerName}, ${prose.charAt(0).toLowerCase() + prose.slice(1)}`,
    (c, prose) => `Paired directly with ${c.partnerName}, Chiron brings steady perspective: ${prose.charAt(0).toLowerCase() + prose.slice(1)}`
  ];

  const chironCards = (m.chironLinks || []).slice(0, 5).map((c, i) => {
    const baseProse = CHIRON_PARTNER_PROSE[c.partnerId] || "Earned wisdom backs practical trust and steady follow-through here.";
    return {
      id: `chiron-card-${i + 1}`,
      title: `Chiron & ${c.partnerName}`,
      badge: c.isExactPrecision ? "Exact Alignment" : "Supportive Link",
      pill: `${c.type} \u00B7 ${c.orbText} \u00B7 ${c.dimension}`,
      selectId: c.dimension.startsWith("Heliocentric") ? c.partnerId : (profile.items[c.partnerId] ? c.partnerId : "chiron"),
      frame: c.dimension.startsWith("Heliocentric") ? "helio" : "geo",
      body: chironOpeners[i % chironOpeners.length](c, baseProse)
    };
  });

  const saturnOpeners = [
    (s, prose) => `Saturn's close angle to ${s.partnerName} calls for honest pacing: ${prose.charAt(0).toLowerCase() + prose.slice(1)}`,
    (s, prose) => `With Saturn pressing on ${s.partnerName}, ${prose.charAt(0).toLowerCase() + prose.slice(1)}`,
    (s, prose) => `Around ${s.partnerName}, Saturn rewards clear boundaries: ${prose.charAt(0).toLowerCase() + prose.slice(1)}`
  ];

  const saturnCards = (m.saturnChecks || []).slice(0, 4).map((s, i) => {
    const baseProse = SATURN_PARTNER_PROSE[s.partnerId] || "Clear agreements and unhurried follow-through prevent unnecessary wear and tear.";
    return {
      id: `saturn-card-${i + 1}`,
      title: `Saturn & ${s.partnerName}`,
      badge: "Pacing & Standards",
      pill: `${s.type} \u00B7 ${s.orbText} \u00B7 ${s.dimension}`,
      selectId: s.dimension.startsWith("Heliocentric") ? s.partnerId : (profile.items[s.partnerId] ? s.partnerId : "saturn"),
      frame: s.dimension.startsWith("Heliocentric") ? "helio" : "geo",
      body: saturnOpeners[i % saturnOpeners.length](s, baseProse)
    };
  });

  const decOpeners = [
    (d, aObj, bObj) => `${d.aName} and ${d.bName} travel on ${d.type === "Parallel" ? "the same side" : "mirrored north-south sides"} of the celestial equator, blending ${aObj.shortRole.toLowerCase()} with ${bObj.shortRole.toLowerCase()}.`,
    (d, aObj, bObj) => `Matching vertical distance from the equator links ${d.aName} (${aObj.signName}) with ${d.bName} (${bObj.signName}), so ${aObj.shortRole.toLowerCase()} reinforces ${bObj.shortRole.toLowerCase()}.`,
    (d, aObj, bObj) => `Even when zodiac degrees differ, ${d.aName} and ${d.bName} meet vertically in the sky, connecting ${aObj.shortRole.toLowerCase()} directly to ${bObj.shortRole.toLowerCase()}.`
  ];

  const declinationCards = (m.decAspects || []).slice(0, 6).map((d, i) => {
    const aObj = profile.items[d.a] || profile.items.sun;
    const bObj = profile.items[d.b] || profile.items.moon;
    return {
      id: `dec-card-${i + 1}`,
      title: `${d.aName} & ${d.bName}`,
      badge: d.isExactPrecision ? `Exact ${d.type}` : d.type,
      pill: `${aObj.decLabel} / ${bObj.decLabel} (\u0394 ${d.orbText})`,
      selectId: d.a,
      body: decOpeners[i % decOpeners.length](d, aObj, bObj)
    };
  });

  return {
    overview,
    chironCards,
    saturnCards,
    declinationCards
  };
}

function hydrateCoupleSynastry(profileA, profileB, synastryBundle, relationshipContext = "romantic") {
  const ctx = relationshipContext === "platonic" || relationshipContext === "professional" ? relationshipContext : "romantic";
  const top = synastryBundle.synastryLinks[0];
  if (profileA.relationshipMultisystem?.overview?.length) {
    synastryBundle.overview = profileA.relationshipMultisystem.overview;
  } else {
    synastryBundle.overview = top
      ? [
          `Between {{PERSON_A}} and {{PERSON_B}}, the closest cross-chart connection links {{PERSON_A}}'s ${profileA.items[top.aNode].signName} ${profileA.items[top.aNode].name} with {{PERSON_B}}'s ${profileB.items[top.bNode].signName} ${profileB.items[top.bNode].name}.`,
          `Comparing placements side by side highlights where mutual recognition lands effortlessly and where honest translation saves friction.`
        ]
      : [`Compare placements across both charts to see how your priorities and daily rhythms meet.`];
  }

  const contextTag = ctx === "professional" ? "Working Together" : ctx === "platonic" ? "In Friendship" : "Close Bond";

  const followByContext = {
    romantic: [
      (a, b, meta) => `In closeness, {{PERSON_A}}'s ${contextualPlanetRole(a, "romantic")} and {{PERSON_B}}'s ${contextualPlanetRole(b, "romantic")} wake each other up right away. ${meta.plainHint}`,
      (a, b, meta) => `${meta.plainHint} At home, {{PERSON_A}}'s ${contextualPlanetRole(a, "romantic")} brings warmth directly to {{PERSON_B}}'s ${contextualPlanetRole(b, "romantic")}.`,
      (a, b, meta) => `Day to day, affectionate trust deepens where {{PERSON_A}}'s ${contextualPlanetRole(a, "romantic")} meets {{PERSON_B}}'s ${contextualPlanetRole(b, "romantic")}. ${meta.plainHint}`,
      (a, b, meta) => `Evening rhythm and emotional openness grow naturally as {{PERSON_A}}'s ${contextualPlanetRole(a, "romantic")} answers {{PERSON_B}}'s ${contextualPlanetRole(b, "romantic")}.`,
      (a, b, meta) => `${meta.plainHint} Mutual care stays audible whenever {{PERSON_A}}'s ${contextualPlanetRole(a, "romantic")} pairs with {{PERSON_B}}'s ${contextualPlanetRole(b, "romantic")}.`
    ],
    platonic: [
      (a, b, meta) => `As friends, {{PERSON_A}}'s ${contextualPlanetRole(a, "platonic")} sparks easy candor alongside {{PERSON_B}}'s ${contextualPlanetRole(b, "platonic")}. ${meta.plainHint}`,
      (a, b, meta) => `${meta.plainHint} Over coffee or late-night talk, {{PERSON_A}}'s ${contextualPlanetRole(a, "platonic")} trades quick insight with {{PERSON_B}}'s ${contextualPlanetRole(b, "platonic")}.`,
      (a, b, meta) => `Loyalty grows naturally when {{PERSON_A}}'s ${contextualPlanetRole(a, "platonic")} riffs off {{PERSON_B}}'s ${contextualPlanetRole(b, "platonic")} without social stiffness.`,
      (a, b, meta) => `Shared humor and steady support come alive right where {{PERSON_A}}'s ${contextualPlanetRole(a, "platonic")} backs up {{PERSON_B}}'s ${contextualPlanetRole(b, "platonic")}.`,
      (a, b, meta) => `${meta.plainHint} Casual hangouts stay authentic because {{PERSON_A}}'s ${contextualPlanetRole(a, "platonic")} gives space to {{PERSON_B}}'s ${contextualPlanetRole(b, "platonic")}.`
    ],
    professional: [
      (a, b, meta) => `On active deliverables, {{PERSON_A}}'s ${contextualPlanetRole(a, "professional")} reinforces {{PERSON_B}}'s ${contextualPlanetRole(b, "professional")} during fast pivots. ${meta.plainHint}`,
      (a, b, meta) => `${meta.plainHint} In project reviews, {{PERSON_A}}'s ${contextualPlanetRole(a, "professional")} sharpens {{PERSON_B}}'s ${contextualPlanetRole(b, "professional")} into clear next steps.`,
      (a, b, meta) => `Clear ownership turns {{PERSON_A}}'s ${contextualPlanetRole(a, "professional")} and {{PERSON_B}}'s ${contextualPlanetRole(b, "professional")} into reliable momentum toward deadlines.`,
      (a, b, meta) => `Under tight schedules, {{PERSON_A}}'s ${contextualPlanetRole(a, "professional")} balances {{PERSON_B}}'s ${contextualPlanetRole(b, "professional")} so key risks stay visible.`,
      (a, b, meta) => `${meta.plainHint} Shared execution gets sharper when {{PERSON_A}}'s ${contextualPlanetRole(a, "professional")} pairs directly with {{PERSON_B}}'s ${contextualPlanetRole(b, "professional")}.`
    ]
  };

  synastryBundle.synastryLinks.forEach((link, idx) => {
    const itemA = profileA.items[link.aNode];
    const itemB = profileB.items[link.bNode];
    const meta = ASPECT_META[link.aspectType] || ASPECT_META.Conjunction;
    link.tag = `${meta.friendlyTag} \u00B7 ${contextTag}`;
    link.title = `${itemA.name} & ${itemB.name}: ${meta.friendlyTag} (${itemA.signName} / ${itemB.signName})`;

    const leadVariants = [
      `{{PERSON_A}}'s ${itemA.signName} ${itemA.name} meets {{PERSON_B}}'s ${itemB.signName} ${itemB.name} in a close ${link.aspectType.toLowerCase()}.`,
      `Across the two charts, {{PERSON_A}}'s ${itemA.name} in ${itemA.signName} connects directly with {{PERSON_B}}'s ${itemB.name} in ${itemB.signName}.`,
      `A tight ${link.aspectType.toLowerCase()} links {{PERSON_A}}'s ${itemA.signName} ${itemA.name} alongside {{PERSON_B}}'s ${itemB.signName} ${itemB.name}.`
    ];
    const followFns = followByContext[ctx];
    link.body = `${leadVariants[idx % leadVariants.length]} ${followFns[idx % followFns.length](itemA, itemB, meta)}`;
  });
}

function buildMagiCoupleReadings(profileA, profileB, mc, relationshipContext = "romantic") {
  const ctx = relationshipContext === "platonic" || relationshipContext === "professional" ? relationshipContext : "romantic";
  const tokName = raw => String(raw || "")
    .replace(new RegExp(`^${escapeRx(profileA.name)}'s\\b`), "{{PERSON_A}}'s")
    .replace(new RegExp(`^${escapeRx(profileB.name)}'s\\b`), "{{PERSON_B}}'s");

  const polyAll = [...(mc.combinedGeoPolygons || []), ...(mc.combinedHelioPolygons || [])];
  const polyNoun = polyAll.length === 1 ? "polygon" : "polygons";
  const chironNoun = mc.chironLinks.length === 1 ? "alignment" : "alignments";
  const latNoun = mc.crossDec.length === 1 ? "connection" : "connections";

  const overview = ctx === "professional"
    ? [
        `Overlaying {{PERSON_A}} and {{PERSON_B}} under three-degree multi-dimensional geometry highlights ${mc.chironLinks.length} constructive Chiron ${chironNoun} and ${polyAll.length} combined symmetrical ${polyNoun} built for shared execution.`,
        `Cross-chart sky latitudes add ${mc.crossDec.length} north-south ${latNoun} while Saturn points to where explicit milestones keep deadlines and accountability steady.`
      ]
    : ctx === "platonic"
      ? [
          `Overlaying {{PERSON_A}} and {{PERSON_B}} under three-degree multi-dimensional geometry reveals ${mc.chironLinks.length} supportive Chiron ${chironNoun} and ${polyAll.length} shared symmetrical ${polyNoun} behind easy camaraderie.`,
          `Cross-chart sky latitudes add ${mc.crossDec.length} north-south ${latNoun} while Saturn marks where direct expectations protect long-term friendship.`
        ]
      : [
          `Overlaying {{PERSON_A}} and {{PERSON_B}} under three-degree multi-dimensional geometry surfaces ${mc.chironLinks.length} supportive Chiron ${chironNoun} and ${polyAll.length} shared symmetrical ${polyNoun}.`,
          `Cross-chart sky latitudes add ${mc.crossDec.length} north-south ${latNoun} while Saturn highlights where explicit communication keeps long-term closeness steady.`
        ];

  const polyTail = ctx === "professional"
    ? "locks both collaborators into coordinated project momentum."
    : ctx === "platonic"
      ? "keeps shared interests and hangout plans clicking naturally."
      : "locks both people into coordinated everyday rhythm.";

  const polygonCards = polyAll.slice(0, 5).map((p, i) => ({
    id: `couple-poly-${i + 1}`,
    title: `${p.name} (${p.frame === "helio" ? "Sun-Centered" : "Earth-Centered"})`,
    badge: p.shortRole,
    pill: `Avg \u0394 ${p.avgOrb}\u00B0`,
    body: `${POLYGON_PROSE_BY_KIND[p.patternKind] || "Shared multi-planet symmetry uniting both charts."} Together, ${tokName(p.subtitle)} ${polyTail}`
  }));

  const chironBadge = ctx === "professional"
    ? "Collaborative Trust"
    : ctx === "platonic"
      ? "Easy Goodwill"
      : "Chiron Alignment";
  const chironCloser = ctx === "professional"
    ? "mutual respect and constructive candor build steadily across projects."
    : ctx === "platonic"
      ? "warm camaraderie and loyal backing show up without forced effort."
      : "affection and goodwill build without forcing it.";

  const chironContextOverrides = ctx === "professional"
    ? {
        venus: "Shared aesthetic judgment and genuine professional goodwill land easily here, making creative collaboration enjoyable.",
        moon: "Steady emotional poise and mutual respect keep daily teamwork calm even during demanding sprints."
      }
    : ctx === "platonic"
      ? {
          venus: "Easy camaraderie, shared taste, and genuine appreciation land naturally here, turning time together into lasting loyalty.",
          moon: "Emotional honesty and dependable care reinforce one another here, making friendship feel relaxed and real."
        }
      : {};

  const chironCards = (mc.chironLinks || []).slice(0, 6).map((c, i) => {
    const base = chironContextOverrides[c.partnerId] || CHIRON_PARTNER_PROSE[c.partnerId] || "Mutual trust and candid warmth land naturally between both charts.";
    return {
      id: `couple-chiron-${i + 1}`,
      title: `${tokName(c.chironLabel)} + ${tokName(c.partnerName)}`,
      badge: c.isExactPrecision ? `Exact ${chironBadge}` : chironBadge,
      pill: `${c.type} \u00B7 ${c.orbText} \u00B7 ${c.dimension}`,
      body: i % 2 === 0
        ? `Linking ${tokName(c.chironLabel)} with ${tokName(c.partnerName)}: ${base.charAt(0).toLowerCase() + base.slice(1)}`
        : `${base} Between ${tokName(c.chironLabel)} and ${tokName(c.partnerName)}, ${chironCloser}`
    };
  });

  const saturnBadge = ctx === "professional"
    ? "Accountability Check"
    : ctx === "platonic"
      ? "Boundary Check"
      : "Pacing & Candor Check";
  const saturnCloser = ctx === "professional"
    ? "protects clear ownership and fair deadlines."
    : ctx === "platonic"
      ? "keeps expectations clean and relaxed."
      : "protects mutual respect and closeness.";

  const saturnContextOverrides = ctx === "professional"
    ? {
        venus: "Shared standards and collaborative trust require clear terms here: stating expectations plainly early prevents silent friction when deadlines tighten.",
        moon: "Emotional fatigue shows up quickly if unspoken scope creep piles up: flagging workload limits early keeps team trust intact."
      }
    : ctx === "platonic"
      ? {
          venus: "Diplomacy and shared taste carry real staying power here: naming boundaries plainly early prevents quiet distance during busy months.",
          moon: "Mood fatigue shows up quickly if unspoken favors or expectations pile up: saying plainly when you need space keeps friendship easy."
        }
      : {};

  const saturnCards = (mc.saturnChecks || []).slice(0, 5).map((s, i) => {
    const base = saturnContextOverrides[s.partnerId] || SATURN_PARTNER_PROSE[s.partnerId] || "Clear agreements and fair pacing keep pressure from turning into silent friction.";
    return {
      id: `couple-saturn-${i + 1}`,
      title: `${tokName(s.saturnLabel)} & ${tokName(s.partnerName)}`,
      badge: saturnBadge,
      pill: `${s.type} \u00B7 ${s.orbText} \u00B7 ${s.dimension}`,
      body: i % 2 === 0
        ? `Where ${tokName(s.saturnLabel)} meets ${tokName(s.partnerName)}, ${base.charAt(0).toLowerCase() + base.slice(1)}`
        : `${base} Naming expectations early between ${tokName(s.saturnLabel)} and ${tokName(s.partnerName)} ${saturnCloser}`
    };
  });

  return {
    overview,
    polygonCards,
    chironCards,
    saturnCards
  };
}

function formatShortMonthDay(iso) {
  const parts = String(iso || "").split("-").map(Number);
  if (parts.length !== 3 || !parts[1] || !parts[2]) return iso || "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[(parts[1] - 1) % 12]} ${parts[2]}`;
}

function buildPlainChapterTitle(hit) {
  const areaPhrase = PLAIN_TARGET_AREAS[hit?.nId] || "everyday priorities";
  const titleArea = areaPhrase.replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\bAnd\b/g, "and");
  const aspectCat = hit?.aspectType === "Conjunction"
    ? "focus"
    : ["Trine", "Sextile", "Parallel"].includes(hit?.aspectType)
      ? "support"
      : "stretch";
  const themeVerb = PLAIN_OUTER_THEMES[hit?.tId]?.[aspectCat] || "Long-Range Focus Around";
  return `${themeVerb} ${titleArea}`;
}

export function hydrateTransitReadings(transitBundle, profile, otherTransitBundle = null, otherProfile = null, relationshipContext = "romantic") {
  if (!transitBundle) return null;
  const isMagi = profile.effectiveHouseSystem === "magi";
  const lun = transitBundle.lunation;
  const nextLun = lun?.nextLunationSummary;

  const moonEl = SIGNS.find(s => s.name === transitBundle.moonSign)?.el || "Earth";
  const phaseName = String(lun?.phaseName || "");
  const phaseGroup = phaseName === "New Moon"
    ? "new"
    : phaseName === "Full Moon"
      ? "full"
      : (phaseName.includes("Waxing") || phaseName === "First Quarter")
        ? "waxing"
        : "waning";
  const tone = PLAIN_MOON_TONE[`${moonEl}_${phaseGroup}`] || PLAIN_MOON_TONE.Earth_waxing;

  transitBundle.dailyHeadline = tone.dailyHeadline;
  transitBundle.dailyGuidance = {
    goodFor: tone.goodFor,
    watchFor: tone.watchFor
  };

  const spotDesc = !isMagi && transitBundle.moonHouse && HOUSE_SHORT_SPOTS[transitBundle.moonHouse]
    ? `, especially around ${HOUSE_SHORT_SPOTS[transitBundle.moonHouse]}`
    : "";
  const nextLunNote = nextLun
    ? ` A wider seasonal reset arrives on ${formatShortMonthDay(nextLun.dateIso)}.`
    : "";
  const rxPlainNote = transitBundle.rxPlanets.length
    ? "Several background cycles favor reviewing old commitments and finishing loose ends before starting from scratch."
    : "Background pacing stays clear and forward-moving, supporting direct decisions and straightforward follow-through.";

  transitBundle.skySummary = [
    `Today favors ${tone.goodFor.toLowerCase()}${spotDesc}.${nextLunNote}`,
    rxPlainNote
  ];

  const transitTargetClosers = [
    (lead, area, arena) => `${lead} ${area}${arena}.`,
    (lead, area, arena) => `Attention turns steadily toward ${area}${arena}: ${lead.charAt(0).toLowerCase() + lead.slice(1)} this lane.`,
    (lead, area, arena) => `In day-to-day ${area}${arena}, ${lead.charAt(0).toLowerCase() + lead.slice(1)} what matters most.`,
    (lead, area, arena) => `${lead} your ${area}${arena} over this chapter.`,
    (lead, area, arena) => `Practical choices around ${area}${arena} sit front and center as ${lead.charAt(0).toLowerCase() + lead.slice(1)} them.`,
    (lead, area, arena) => `Around ${area}${arena}, ${lead.charAt(0).toLowerCase() + lead.slice(1)} your daily routine.`,
    (lead, area, arena) => `This chapter puts weight on ${area}${arena}, where ${lead.charAt(0).toLowerCase() + lead.slice(1)} steady effort.`,
    (lead, area, arena) => `Everyday habits tied to ${area}${arena} respond directly as ${lead.charAt(0).toLowerCase() + lead.slice(1)} them.`
  ];

  const motionHints = {
    "Building": [
      "Still tightening toward peak strength, so decisions made now carry forward momentum.",
      "Approaching peak focus over coming days, making early preparation worthwhile.",
      "Gathering steam right now while options stay open.",
      "Moving closer to full weight over the days ahead.",
      "Steadily gaining clarity as this chapter builds."
    ],
    "Stationary Peak": [
      "Holding near full strength this week, marking a clear turning point.",
      "Sitting right at peak emphasis before gradually shifting gear.",
      "Standing at maximum focus and asking for unhurried attention.",
      "Pausing at peak intensity so key lessons sink in cleanly.",
      "Holding steady with concentrated weight right now."
    ],
    "Easing": [
      "Now easing past peak pressure, letting you integrate lessons and clear the desk.",
      "Gradually loosening its grip so practical follow-through replaces raw urgency.",
      "Moving past the sharpest point into steadier territory.",
      "Settling down day by day as the dust clears.",
      "Stepping back from peak demand so new habits stick."
    ]
  };

  const ARENA_PREPS = [
    "especially in",
    "felt across",
    "showing up in",
    "shaping",
    "centered on",
    "tied directly to"
  ];

  transitBundle.tier1Chapters.forEach((hit, idx) => {
    const areaPhrase = PLAIN_TARGET_AREAS[hit.nId] || "everyday priorities";
    const houseArena = !isMagi && hit.nHouse && HOUSE_SHORT_SPOTS[hit.nHouse]
      ? `, ${ARENA_PREPS[idx % ARENA_PREPS.length]} ${HOUSE_SHORT_SPOTS[hit.nHouse]}`
      : "";

    const outerLead = TRANSIT_OUTER_PROSE[hit.tId]?.[hit.aspectType] || "Long-range focus gathers around";
    const mArr = motionHints[hit.motion] || motionHints.Building;
    const mSentence = mArr[idx % mArr.length];
    const moonCaveat = hit.approxMoon ? " (Exact daily timing is approximate without birth time.)" : "";
    const closerFn = transitTargetClosers[idx % transitTargetClosers.length];

    hit.plainTitle = buildPlainChapterTitle(hit);
    hit.timingBadge = hit.motion === "Stationary Peak"
      ? "Peak This Week"
      : hit.motion === "Easing"
        ? "Easing Out"
        : hit.nextPeakIso
          ? `Building \u00B7 Peaks ${formatShortMonthDay(hit.nextPeakIso)}`
          : "Building";

    hit.readingTitle = `${hit.tName} ${hit.aspectType} Natal ${hit.nName}`;
    hit.readingTag = hit.isChironSupport ? "Chiron Opening" : hit.isSaturnCheck ? "Saturn Reality Check" : hit.motion;
    hit.pillCoords = `${hit.dimension} \u00B7 \u0394 ${hit.orbText}${hit.arcSummary ? ` \u00B7 ${hit.arcSummary}` : ""}`;
    hit.readingBody = `${closerFn(outerLead, areaPhrase, houseArena)} ${mSentence}${moonCaveat}`;
  });

  transitBundle.tier2Weather.forEach((hit, idx) => {
    const areaPhrase = PLAIN_TARGET_AREAS[hit.nId] || "daily rhythm";
    const titleArea = areaPhrase.replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\bAnd\b/g, "and");
    const innerTheme = PLAIN_INNER_THEMES[hit.tId] || "Daily Shift Around";
    const innerLead = TRANSIT_INNER_PROSE[hit.tId] || "Short-term focus gathers around";
    const mArr = motionHints[hit.motion] || motionHints.Building;

    hit.plainTitle = `${innerTheme} ${titleArea}`;
    hit.timingBadge = hit.motion === "Stationary Peak"
      ? "Strongest Today"
      : hit.motion === "Easing"
        ? "Fading Out"
        : "Picking Up";
    hit.readingTitle = `${hit.tName} ${hit.aspectType} Natal ${hit.nName}`;
    hit.readingTag = `${hit.motion} \u00B7 Short-Term`;
    hit.pillCoords = `${hit.dimension} \u00B7 \u0394 ${hit.orbText}`;
    hit.readingBody = `${innerLead} ${areaPhrase}. ${mArr[(idx + 1) % mArr.length]}`;
  });

  if (otherTransitBundle && otherProfile) {
    const ctx = relationshipContext === "platonic" || relationshipContext === "professional" ? relationshipContext : "romantic";
    const topA = transitBundle.tier1Chapters[0];
    const topB = otherTransitBundle.tier1Chapters[0];
    const titleA = topA ? (topA.plainTitle || buildPlainChapterTitle(topA)) : "";
    const titleB = topB ? (topB.plainTitle || buildPlainChapterTitle(topB)) : "";
    const p1 = topA && topB
      ? `Right now, {{PERSON_A}} is working through ${titleA.toLowerCase()} while {{PERSON_B}} focuses on ${titleB.toLowerCase()}.`
      : `Both schedules move through a similar seasonal rhythm on ${transitBundle.targetDateIso}.`;
    const p2 = ctx === "professional"
      ? `Comparing your active themes side by side shows who is carrying a heavier workload this week so you can trim unnecessary meetings or rebalance deadlines.`
      : ctx === "platonic"
        ? `Comparing your active themes side by side shows who is carrying heavier pressure this week and when a low-key check-in or easy hangout lands best.`
        : `Comparing your active themes side by side shows who is carrying heavier pressure this week and where an unhurried evening together helps most.`;

    transitBundle.sharedWeek = {
      headline: `Shared Weekly Weather \u00B7 ${formatShortMonthDay(transitBundle.targetDateIso)}`,
      paragraphs: [p1, p2],
      topA: transitBundle.tier1Chapters.slice(0, 3),
      topB: otherTransitBundle.tier1Chapters.slice(0, 3)
    };
  }

  return transitBundle;
}

function escapeRx(s) {
  return String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Complete Myers-Briggs (16 types, 8 cognitive functions) & Enneagram (9 cores, wings, instincts) catalog.

export const FUNCTION_META = {
  Ni: {
    code: "Ni",
    name: "Introverted Intuition",
    shortTag: "Convergent Foresight",
    planetLinks: ["saturn", "pluto", "uranus"],
    summary: "Distills scattered signals into one underlying trajectory and spots long-range consequences early."
  },
  Ne: {
    code: "Ne",
    name: "Extraverted Intuition",
    shortTag: "Lateral Pattern-Spotting",
    planetLinks: ["mercury", "uranus", "jupiter"],
    summary: "Scans wide conceptual territory at speed, linking separate domains and opening fresh angles."
  },
  Ti: {
    code: "Ti",
    name: "Introverted Thinking",
    shortTag: "Internal Logic Audit",
    planetLinks: ["mercury", "saturn", "chiron"],
    summary: "Strips claims down to first principles and tests whether the internal mechanics actually hold together."
  },
  Te: {
    code: "Te",
    name: "Extraverted Thinking",
    shortTag: "Operational Execution",
    planetLinks: ["mars", "saturn", "sun"],
    summary: "Organizes resources, timelines, and measurable milestones so plans turn into finished reality."
  },
  Fi: {
    code: "Fi",
    name: "Introverted Feeling",
    shortTag: "Inner Integrity Compass",
    planetLinks: ["moon", "venus", "pluto"],
    summary: "Checks every choice against personal conscience, lived authenticity, and quiet loyalty."
  },
  Fe: {
    code: "Fe",
    name: "Extraverted Feeling",
    shortTag: "Relational Calibration",
    planetLinks: ["venus", "moon", "jupiter"],
    summary: "Reads unspoken room dynamics, shared morale, and how words land on other people in real time."
  },
  Si: {
    code: "Si",
    name: "Introverted Sensing",
    shortTag: "Grounded Continuity",
    planetLinks: ["moon", "saturn", "mercury"],
    summary: "Anchors judgment in lived precedent, bodily rhythm, reliable craft, and concrete detail."
  },
  Se: {
    code: "Se",
    name: "Extraverted Sensing",
    shortTag: "Tactile Presence",
    planetLinks: ["mars", "sun", "venus"],
    summary: "Engages physical reality directly through sharp timing, sensory awareness, and immediate action."
  }
};

export const MBTI_TYPES = {
  INTJ: { code: "INTJ", title: "Long-Horizon Strategist", stack: ["Ni", "Te", "Fi", "Se"], shadow: "ENTP" },
  INTP: { code: "INTP", title: "First-Principles Architect", stack: ["Ti", "Ne", "Si", "Fe"], shadow: "ENTJ" },
  ENTJ: { code: "ENTJ", title: "Decisive Systems Builder", stack: ["Te", "Ni", "Se", "Fi"], shadow: "INTP" },
  ENTP: { code: "ENTP", title: "Rapid Pattern Explorer", stack: ["Ne", "Ti", "Fe", "Si"], shadow: "INTJ" },
  INFJ: { code: "INFJ", title: "Perceptive Pattern Reader", stack: ["Ni", "Fe", "Ti", "Se"], shadow: "ENFP" },
  INFP: { code: "INFP", title: "Authentic Meaning Crafter", stack: ["Fi", "Ne", "Si", "Te"], shadow: "ENFJ" },
  ENFJ: { code: "ENFJ", title: "Relational Catalyst", stack: ["Fe", "Ni", "Se", "Ti"], shadow: "INFP" },
  ENFP: { code: "ENFP", title: "Imaginative Spark & Connector", stack: ["Ne", "Fi", "Te", "Si"], shadow: "INFJ" },
  ISTJ: { code: "ISTJ", title: "Steady Anchor & Craftsperson", stack: ["Si", "Te", "Fi", "Ne"], shadow: "ESTP" },
  ISFJ: { code: "ISFJ", title: "Attentive Steward", stack: ["Si", "Fe", "Ti", "Ne"], shadow: "ESFP" },
  ESTJ: { code: "ESTJ", title: "Practical Organizer", stack: ["Te", "Si", "Ne", "Fi"], shadow: "ISTP" },
  ESFJ: { code: "ESFJ", title: "Warm Community Host", stack: ["Fe", "Si", "Ne", "Ti"], shadow: "ISFP" },
  ISTP: { code: "ISTP", title: "Cool-Headed Tactician", stack: ["Ti", "Se", "Ni", "Fe"], shadow: "ESTJ" },
  ISFP: { code: "ISFP", title: "Sensory Artisan", stack: ["Fi", "Se", "Ni", "Te"], shadow: "ESFJ" },
  ESTP: { code: "ESTP", title: "Kinetic Problem-Solver", stack: ["Se", "Ti", "Fe", "Ni"], shadow: "ISTJ" },
  ESFP: { code: "ESFP", title: "Vivid Performer & Realist", stack: ["Se", "Fi", "Te", "Ni"], shadow: "ISFJ" }
};

export const ENNEAGRAM_CORES = {
  1: {
    num: 1,
    name: "Type 1 · Principled Reformer",
    center: "Gut",
    wings: ["1w9", "1w2"],
    coreDrive: "Integrity, high craftsmanship, and setting crooked systems right.",
    planetLinks: ["saturn", "mercury"]
  },
  2: {
    num: 2,
    name: "Type 2 · Devoted Ally",
    center: "Heart",
    wings: ["2w1", "2w3"],
    coreDrive: "Warm generosity, anticipating human needs, and earning close bond.",
    planetLinks: ["venus", "moon"]
  },
  3: {
    num: 3,
    name: "Type 3 · Driven Achiever",
    center: "Heart",
    wings: ["3w2", "3w4"],
    coreDrive: "Visible excellence, effective execution, and tangible accomplishment.",
    planetLinks: ["sun", "mars"]
  },
  4: {
    num: 4,
    name: "Type 4 · Discerning Individualist",
    center: "Heart",
    wings: ["4w3", "4w5"],
    coreDrive: "Emotional honesty, personal depth, and unmistakable aesthetic identity.",
    planetLinks: ["moon", "venus", "pluto"]
  },
  5: {
    num: 5,
    name: "Type 5 · Focused Investigator",
    center: "Head",
    wings: ["5w4", "5w6"],
    coreDrive: "Deep comprehension, self-sufficiency, and protecting mental bandwidth.",
    planetLinks: ["mercury", "uranus", "saturn"]
  },
  6: {
    num: 6,
    name: "Type 6 · Vigilant Strategist",
    center: "Head",
    wings: ["6w5", "6w7"],
    coreDrive: "Preparedness, Stress-testing weak assumptions, and Ride-or-die loyalty.",
    planetLinks: ["saturn", "mercury", "moon"]
  },
  7: {
    num: 7,
    name: "Type 7 · Horizon Seeker",
    center: "Head",
    wings: ["7w6", "7w8"],
    coreDrive: "Freedom of motion, intellectual range, and turning friction into momentum.",
    planetLinks: ["jupiter", "uranus", "sun"]
  },
  8: {
    num: 8,
    name: "Type 8 · Sovereign Protector",
    center: "Gut",
    wings: ["8w7", "8w9"],
    coreDrive: "Autonomy, direct strength, and shielding your inner circle from control.",
    planetLinks: ["mars", "pluto", "sun"]
  },
  9: {
    num: 9,
    name: "Type 9 · Grounded Peacemaker",
    center: "Gut",
    wings: ["9w8", "9w1"],
    coreDrive: "Steady equilibrium, unhurried presence, and seeing every side fairly.",
    planetLinks: ["venus", "moon", "neptune"]
  }
};

export const WING_HINTS = {
  "1w9": "Calm, measured idealist with quiet standards",
  "1w2": "Hands-on advocate blending rigor with active care",
  "2w1": "Principled helper focused on steady, quiet service",
  "2w3": "Warm, charismatic host and connector",
  "3w2": "Engaging builder who rallies people around shared wins",
  "3w4": "Craft-focused professional blending polish with depth",
  "4w3": "Aesthetic realist turning distinct taste into finished form",
  "4w5": "Introspective creator drawn to original symbolism",
  "5w4": "Independent thinker blending precision with artistic nuance",
  "5w6": "Systematic troubleshooter and empirical problem-solver",
  "6w5": "Analytical guardian relying on verified preparation",
  "6w7": "Warm, witty realist balancing caution with camaraderie",
  "7w6": "Playful collaborator pairing curiosity with loyalty",
  "7w8": "Bold pragmatist who chases freedom with real grit",
  "8w7": "High-energy maverick guarding independence and momentum",
  "8w9": "Calm, immovable anchor holding quiet authority",
  "9w8": "Grounded, easygoing presence with a stubborn backbone",
  "9w1": "Thoughtful mediator guided by gentle order and craft"
};

export const INSTINCT_STACKS = {
  "sp/sx": { code: "sp/sx", label: "sp/sx · Sanctuary & Depth", sub: "Physical grounding first · One-on-one depth second · Group noise last" },
  "sp/so": { code: "sp/so", label: "sp/so · Practical Steward", sub: "Material rhythm first · Community dependability second · Intensity last" },
  "sx/sp": { code: "sx/sp", label: "sx/sp · Focused Spark & Fortress", sub: "One-on-one immersion first · Protected base second · Group politics last" },
  "sx/so": { code: "sx/so", label: "sx/so · Magnetic Catalyst", sub: "Direct chemistry first · Cultural electricity second · Routine last" },
  "so/sp": { code: "so/sp", label: "so/sp · Cultural & Tactile Anchor", sub: "Social radar first · Grounded steadiness second · Volatility last" },
  "so/sx": { code: "so/sx", label: "so/sx · Warm Connector", sub: "Group attunement first · Personal spark second · Solitary upkeep last" }
};

export function describeTypologyBadge(mbtiCode, ennCore, ennWing, instinct) {
  const parts = [];
  if (mbtiCode && MBTI_TYPES[mbtiCode]) {
    parts.push(mbtiCode);
  }
  if (ennCore && ENNEAGRAM_CORES[ennCore]) {
    const eLabel = ennWing && WING_HINTS[ennWing] ? ennWing : `Type ${ennCore}`;
    parts.push(instinct && INSTINCT_STACKS[instinct] ? `${eLabel} (${instinct})` : eLabel);
  }
  if (!parts.length) return "Solar & Natal Almanac";
  return parts.join(" · ");
}

export function describeMindHeadline(mbtiCode) {
  if (!mbtiCode || !MBTI_TYPES[mbtiCode]) return "Natal Cognitive Lens (MBTI Optional)";
  const m = MBTI_TYPES[mbtiCode];
  return `${m.code} · ${m.title}`;
}

export function describeMindSub(mbtiCode) {
  if (!mbtiCode || !MBTI_TYPES[mbtiCode]) return "Add Myers-Briggs in Settings to map cognitive functions";
  const m = MBTI_TYPES[mbtiCode];
  return m.stack.join("-");
}

export function describeDriveHeadline(ennCore, ennWing, instinct) {
  if (!ennCore || !ENNEAGRAM_CORES[ennCore]) return "Natal Drive Lens (Enneagram Optional)";
  const core = ENNEAGRAM_CORES[ennCore];
  const tag = ennWing && WING_HINTS[ennWing] ? ennWing : `Type ${core.num}`;
  const inst = instinct && INSTINCT_STACKS[instinct] ? ` (${instinct})` : "";
  return `${tag}${inst} · ${core.name.split("·")[1].trim()}`;
}

export function describeDriveSub(ennCore, ennWing, instinct) {
  if (instinct && INSTINCT_STACKS[instinct]) return INSTINCT_STACKS[instinct].sub;
  if (ennWing && WING_HINTS[ennWing]) return WING_HINTS[ennWing];
  if (ennCore && ENNEAGRAM_CORES[ennCore]) return ENNEAGRAM_CORES[ennCore].coreDrive;
  return "Add Enneagram in Settings to map core motivation";
}

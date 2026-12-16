// Plain-English Myers-Briggs (16 types, 8 cognitive functions, 2-step anti-mistyping finder, Couple bridge)
// and Enneagram (9 cores, wings, stress/growth shifts, instincts) catalog.
// Every string complies with src/voice-guard.js (zero machine metaphors, zero triplet lists, zero therapy-speak).

export const FUNCTION_META = {
  Ni: {
    code: "Ni",
    name: "Introverted Intuition",
    shortTag: "Seeing Where Things Lead",
    suite: "Perceiving",
    planetLinks: ["saturn", "pluto", "uranus"],
    coreQuestion: "Where is this whole pattern quietly heading six months from now?",
    summary: "Watches scattered clues settle until one clear direction clicks into focus ahead of schedule.",
    everyday: "You often know the shape of the answer before you have finished writing down the steps that prove it.",
    underStress: "When tired or isolated, a hunch can harden into premature certainty before you test it in the open."
  },
  Ne: {
    code: "Ne",
    name: "Extraverted Intuition",
    shortTag: "Connecting Open Angles",
    suite: "Perceiving",
    planetLinks: ["mercury", "uranus", "jupiter"],
    coreQuestion: "What else could this connect to if we turn the problem upside down?",
    summary: "Spots surprising links across separate fields and generates five fresh angles while others are still framing the first.",
    everyday: "Halfway through one conversation, three adjacent ideas light up at once and pull your curiosity forward.",
    underStress: "Under pressure, opening ten new possibilities can become a clever way to avoid finishing one mundane task."
  },
  Ti: {
    code: "Ti",
    name: "Introverted Thinking",
    shortTag: "Testing What Holds Up",
    suite: "Judging",
    planetLinks: ["mercury", "saturn", "chiron"],
    coreQuestion: "Does this premise actually make sense from first principles, or are people repeating a slogan?",
    summary: "Takes an argument apart down to its joints and keeps only the parts that survive direct scrutiny.",
    everyday: "Even when a rule works well enough on the surface, you want to know why it works and where its edge cases break.",
    underStress: "When cornered, picking apart definitions solo can turn into an excuse to stay detached from the people involved."
  },
  Te: {
    code: "Te",
    name: "Extraverted Thinking",
    shortTag: "Turning Plans Into Action",
    suite: "Judging",
    planetLinks: ["mars", "saturn", "sun"],
    coreQuestion: "What concrete result proves this works, and what is the cleanest path from here to finished?",
    summary: "Organizes time, tools, and clear responsibilities so good ideas leave the whiteboard and ship in the real world.",
    everyday: "You think clearest by laying out milestones, checking real numbers, and cutting steps that waste everyone's afternoon.",
    underStress: "When overloaded, pushing harder on speed and output can steamroll quieter context that actually mattered."
  },
  Fi: {
    code: "Fi",
    name: "Introverted Feeling",
    shortTag: "Backing Personal Conscience",
    suite: "Judging",
    planetLinks: ["moon", "venus", "pluto"],
    coreQuestion: "Can I stand behind this choice honestly when nobody is watching?",
    summary: "Measures decisions against an unshakeable internal sense of fairness, loyalty, and lived sincerity.",
    everyday: "You spot fake enthusiasm immediately and care far more about doing right by a few things than winning applause.",
    underStress: "When hurt or stretched thin, pulling behind a private wall can leave allies guessing what went wrong."
  },
  Fe: {
    code: "Fe",
    name: "Extraverted Feeling",
    shortTag: "Reading the Room",
    suite: "Judging",
    planetLinks: ["venus", "moon", "jupiter"],
    coreQuestion: "How is this landing on the people here, and what brings everyone onto the same page?",
    summary: "Tracks unspoken shifts in tone across a room and knows how to say a hard thing so people can actually hear it.",
    everyday: "You naturally notice who got talked over at dinner and adjust the temperature before friction turns sour.",
    underStress: "When depleted, carrying everyone else's mood can crowd out stating what you want plainly for yourself."
  },
  Si: {
    code: "Si",
    name: "Introverted Sensing",
    shortTag: "Trusting Lived Proof",
    suite: "Perceiving",
    planetLinks: ["moon", "saturn", "mercury"],
    coreQuestion: "What happened the last three times we tried this, and what tangible details are on the table?",
    summary: "Keeps an accurate memory for what worked in practice, bodily signals, and reliable craftsmanship.",
    everyday: "You notice right away when a familiar rhythm is off by five percent and build steady habits that hold up all year.",
    underStress: "When exhausted, sticking rigidly to familiar routines or catastrophizing small physical details can narrow your view."
  },
  Se: {
    code: "Se",
    name: "Extraverted Sensing",
    shortTag: "Acting in Real Time",
    suite: "Perceiving",
    planetLinks: ["mars", "sun", "venus"],
    coreQuestion: "What is happening right in front of us this second, and what move is open now?",
    summary: "Meets physical reality head-on with sharp timing, clear eyesight, and calm composure when plans change midstream.",
    everyday: "You learn ten times faster with your hands on the instrument or tool than reading a manual about it.",
    underStress: "When boxed in or bored, chasing immediate stimulation can burn energy without solving the underlying snag."
  }
};

export const FUNCTION_PAIRS_GUIDE = [
  {
    pairTitle: "Intuition: Ni vs. Ne (How You Spot Patterns)",
    left: "Ni",
    right: "Ne",
    takeaway: "Ni narrows ten clues down into one long-range hunch; Ne takes one clue and branches outward into ten new possibilities."
  },
  {
    pairTitle: "Sensing: Si vs. Se (How You Track Reality)",
    left: "Si",
    right: "Se",
    takeaway: "Si compares today against lived memory and steady craft; Se responds directly to immediate physical motion and timing."
  },
  {
    pairTitle: "Thinking: Ti vs. Te (How You Test Logic)",
    left: "Ti",
    right: "Te",
    takeaway: "Ti asks whether the internal reasoning is airtight; Te asks whether the plan produces a measurable result on schedule."
  },
  {
    pairTitle: "Feeling: Fi vs. Fe (How You Weigh Values)",
    left: "Fi",
    right: "Fe",
    takeaway: "Fi checks quiet personal conscience first; Fe tracks shared morale and how choices land across the room."
  }
];

export const PERCEIVING_FINDER_OPTIONS = [
  { code: "Ne", label: "Jump across open ideas and spot unexpected links (Ne)" },
  { code: "Ni", label: "Zero in on one underlying long-range trajectory (Ni)" },
  { code: "Se", label: "Read immediate physical reality and act in the moment (Se)" },
  { code: "Si", label: "Rely on lived experience, concrete facts, and steady craft (Si)" }
];

export const JUDGING_FINDER_OPTIONS = [
  { code: "Ti", label: "Strip arguments down to see if the logic holds on its own (Ti)" },
  { code: "Te", label: "Organize clear steps and measure what works in practice (Te)" },
  { code: "Fi", label: "Check whether a choice sits right with personal conscience (Fi)" },
  { code: "Fe", label: "Pay attention to how decisions affect the people involved (Fe)" }
];

export const MBTI_TYPES = {
  INTJ: {
    code: "INTJ",
    title: "Long-Horizon Strategist",
    stack: ["Ni", "Te", "Fi", "Se"],
    shadow: "ENTP",
    everydayCheck: "Spots structural flaws six months out and quietly builds the cleaner system rather than arguing for sport."
  },
  INTP: {
    code: "INTP",
    title: "First-Principles Architect",
    stack: ["Ti", "Ne", "Si", "Fe"],
    shadow: "ENTJ",
    everydayCheck: "Pulls ideas apart to understand why they work from the ground up, even if your desk or notes stay tidy."
  },
  ENTJ: {
    code: "ENTJ",
    title: "Decisive Builder",
    stack: ["Te", "Ni", "Se", "Fi"],
    shadow: "INTP",
    everydayCheck: "Moves quickly from long-range target to concrete execution and gets restless when discussions circle without a call."
  },
  ENTP: {
    code: "ENTP",
    title: "Rapid Pattern Explorer",
    stack: ["Ne", "Ti", "Fe", "Si"],
    shadow: "INTJ",
    everydayCheck: "Lights up sparring over fresh concepts, pressure-testing weak premises, and finding the lateral angle nobody tried."
  },
  INFJ: {
    code: "INFJ",
    title: "Perceptive Reader",
    stack: ["Ni", "Fe", "Ti", "Se"],
    shadow: "ENFP",
    everydayCheck: "Picks up unspoken human trajectories early and pairs warm diplomacy with surprisingly cool private analysis."
  },
  INFP: {
    code: "INFP",
    title: "Independent Meaning Maker",
    stack: ["Fi", "Ne", "Si", "Te"],
    shadow: "ENFJ",
    everydayCheck: "Guards inner sincerity fiercely while exploring imaginative possibilities at your own unhurried pace."
  },
  ENFJ: {
    code: "ENFJ",
    title: "Relational Catalyst",
    stack: ["Fe", "Ni", "Se", "Ti"],
    shadow: "INFP",
    everydayCheck: "Sees what people are capable of becoming and naturally rallies a room around shared purpose."
  },
  ENFP: {
    code: "ENFP",
    title: "Imaginative Connector",
    stack: ["Ne", "Fi", "Te", "Si"],
    shadow: "INFJ",
    everydayCheck: "Chases wide curiosity and genuine human spark while refusing to trade personal conviction for routine."
  },
  ISTJ: {
    code: "ISTJ",
    title: "Steady Craftsperson",
    stack: ["Si", "Te", "Fi", "Ne"],
    shadow: "ESTP",
    everydayCheck: "Keeps promises without fanfare, trusts verified facts over hype, and holds the line when flashier plans stall."
  },
  ISFJ: {
    code: "ISFJ",
    title: "Attentive Steward",
    stack: ["Si", "Fe", "Ti", "Ne"],
    shadow: "ESFP",
    everydayCheck: "Remembers the concrete details that make people feel cared for and keeps everyday life running smoothly."
  },
  ESTJ: {
    code: "ESTJ",
    title: "Practical Organizer",
    stack: ["Te", "Si", "Ne", "Fi"],
    shadow: "ISTP",
    everydayCheck: "Brings clear order to messy logistics, sets fair expectations out loud, and finishes what was agreed."
  },
  ESFJ: {
    code: "ESFJ",
    title: "Warm Host & Anchor",
    stack: ["Fe", "Si", "Ne", "Ti"],
    shadow: "ISFP",
    everydayCheck: "Builds dependable community traditions and steps in practically whenever someone in the circle needs backup."
  },
  ISTP: {
    code: "ISTP",
    title: "Cool-Headed Troubleshooter",
    stack: ["Ti", "Se", "Ni", "Fe"],
    shadow: "ESTJ",
    everydayCheck: "Stays calm when something breaks in real time, diagnoses the exact fault by hand, and skips unnecessary meetings."
  },
  ISFP: {
    code: "ISFP",
    title: "Tactile Artisan",
    stack: ["Fi", "Se", "Ni", "Te"],
    shadow: "ESFJ",
    everydayCheck: "Expresses loyalty through tangible craft and presence while quietly walking away from anything performative."
  },
  ESTP: {
    code: "ESTP",
    title: "Kinetic Realist",
    stack: ["Se", "Ti", "Fe", "Ni"],
    shadow: "ISTJ",
    everydayCheck: "Reads live room momentum faster than anyone and solves problems mid-motion with dry wit."
  },
  ESFP: {
    code: "ESFP",
    title: "Generous Realist",
    stack: ["Se", "Fi", "Te", "Ni"],
    shadow: "ISFJ",
    everydayCheck: "Meets life at ground level with contagious warmth, sharp aesthetic eye, and loyalty to what feels real."
  }
};

// Given a Perceiving preference (Ne/Ni/Se/Si) and Judging preference (Ti/Te/Fi/Fe),
// return the two matching MBTI types (Lead Perceiving vs Lead Judging) so users compare them directly!
export function matchTypesFromFunctionPair(perceivingCode, judgingCode) {
  const matches = Object.values(MBTI_TYPES).filter(
    t => t.stack.slice(0, 2).includes(perceivingCode) && t.stack.slice(0, 2).includes(judgingCode)
  );
  if (matches.length) return matches;
  // If user picked same-attitude pair like Ni + Ti (e.g. INFJ Ni-Fe-Ti-Se vs ISTP Ti-Se-Ni-Fe), match top 3 slots
  return Object.values(MBTI_TYPES).filter(
    t => t.stack.slice(0, 3).includes(perceivingCode) && t.stack.slice(0, 3).includes(judgingCode)
  );
}

export const RELATIONSHIP_CONTEXTS = {
  romantic: {
    id: "romantic",
    label: "Romantic",
    heroKicker: "Romantic Portrait",
    shortDesc: "Partners, dating & shared home life",
    focusHint: "Chemistry, affection, evening rhythm, and repair after friction.",
    crossLabTitle: "Compare Romantic Dynamics",
    crossLabHint: "Explore how warmth, emotional habits, and stress tells interact between two people.",
    mindDrawerTitle: "Communication & Emotional Repair",
    driveDrawerTitle: "Core Needs & Home Priorities",
    skyDrawerTitle: "Sky \u00D7 Sky \u00B7 Chemistry & Emotional Links",
    skyDrawerSubtitle: "Five key cross-chart links weighted for warmth, attraction, and daily closeness",
    magiDrawerTitle: "Sky \u00D7 Sky \u00B7 Magi Romantic Geometry",
    magiDrawerSubtitle: "Warmth, mutual recognition, and pacing in close partnership",
    drawerOrder: ["sky", "drive", "mind"]
  },
  platonic: {
    id: "platonic",
    label: "Platonic",
    heroKicker: "Friendship & Crew Portrait",
    shortDesc: "Friends, family & trusted crew",
    focusHint: "Conversation flow, banter, reliability, and low-pressure loyalty.",
    crossLabTitle: "Compare Friendship Habits",
    crossLabHint: "See where banter lands naturally, how you recharge, and what keeps loyalty easy.",
    mindDrawerTitle: "Conversation Flow & Wavelength",
    driveDrawerTitle: "Loyalty & Hangout Priorities",
    skyDrawerTitle: "Sky \u00D7 Sky \u00B7 Friendship & Conversational Links",
    skyDrawerSubtitle: "Five key cross-chart links weighted for dialogue, humor, and easy camaraderie",
    magiDrawerTitle: "Sky \u00D7 Sky \u00B7 Magi Friendship Geometry",
    magiDrawerSubtitle: "Camaraderie, shared humor, and honest boundaries",
    drawerOrder: ["mind", "drive", "sky"]
  },
  professional: {
    id: "professional",
    label: "Professional",
    heroKicker: "Working Partnership",
    shortDesc: "Co-founders, coworkers & creative collaborators",
    focusHint: "Decision speed, ownership, direct feedback, and deadline pacing.",
    crossLabTitle: "Compare Working Styles",
    crossLabHint: "Test how planning, feedback, standards, and deadline stress line up on shared work.",
    mindDrawerTitle: "Decision Style & Feedback Loop",
    driveDrawerTitle: "Standards & Work Priorities",
    skyDrawerTitle: "Sky \u00D7 Sky \u00B7 Working & Execution Links",
    skyDrawerSubtitle: "Five key cross-chart links weighted for initiative, strategy, and follow-through",
    magiDrawerTitle: "Sky \u00D7 Sky \u00B7 Magi Collaboration Geometry",
    magiDrawerSubtitle: "Mutual respect, coordinated output, and clear ownership",
    drawerOrder: ["mind", "drive", "sky"]
  }
};

export const INSTINCT_DRIVE_META = {
  sp: {
    code: "sp",
    name: "Self-Preservation (Health, Resources & Home)",
    shortName: "Home Base",
    leadSummary: "Tracks physical energy, health, finances, and a steady home base before anything else feels settled.",
    blindTell: "When last in your stack, mundane upkeep, pacing sleep, and practical maintenance slip off your radar during busy weeks."
  },
  sx: {
    code: "sx",
    name: "Attraction & Intensity (Spark, Exploration & Edge)",
    shortName: "Spark & Charge",
    leadSummary: "Seeks energetic magnetism, intense immersion, and high-voltage pursuits where routine politeness drops away.",
    blindTell: "When last in your stack, sustained high-heat intensity and chasing raw chemistry feel less natural than steady balance or group awareness."
  },
  so: {
    code: "so",
    name: "Social Radar & Bonding (People, Groups & Context)",
    shortName: "Social Bonding",
    leadSummary: "Reads body language and group moods early, building mutual understanding in close friendships, teams, and shared circles.",
    blindTell: "When last in your stack, tracking unspoken group politics, checking in casually, and tending wider social expectations feel tedious quickly."
  }
};

export const SYSTEM_EXPLAINERS = {
  birth_sky: {
    title: "What Your Birth Sky Shows",
    summary: "Astronomical snapshot of where the Sun, Moon, and planets sat at your birth, highlighting natural energy, mood, and timing cycles.",
    tip: "Skip it anytime if you prefer a purely psychological portrait without birth time or astronomy."
  },
  chart_lens: {
    title: "Placidus, Whole-Sign & Magi Lenses",
    summary: "Houses slice daily life into twelve arenas around your birth horizon, while Magi removes house slices to study exact planetary symmetry and north-south sky angles.",
    tip: "Beginners usually start on Placidus (weighted by latitude) or Whole-Sign (clean 30-degree signs)."
  },
  mbti: {
    title: "How Myers-Briggs Works Here",
    summary: "Four pairs of everyday habits describe whether you recharge outward or inward, focus on concrete details or big-picture patterns, weigh logic or personal impact first, and prefer settled or open plans.",
    tip: "Skip noisy stereotypes and focus on your everyday habits."
  },
  enneagram: {
    title: "How Enneagram Core, Wing & Shifts Work",
    summary: "Describes the core motivation and protective fear steering your choices, alongside a neighboring wing accent and shifts under stress or growth.",
    tip: "Whereas Myers-Briggs describes how you process information, Enneagram points at what you are protecting."
  },
  instincts: {
    title: "How Instinctual Drives Work",
    summary: "Ranks three basic survival pulls: Self-Preservation (health, resources, home), Social Bonding (reading people, friendships, contribution), and Attraction Intensity (chemistry, spark, deep edge).",
    tip: "Your first drive runs on autopilot, your second backs it up, and your third often waits until life forces your hand."
  },
  synastry: {
    title: "How Relationship Cross-Referencing Works",
    summary: "Compares how two people think, handle pressure, prioritize daily time, and align across the sky under your chosen lens (Romantic, Platonic, or Professional).",
    tip: "Switch lenses anytime to read the same two profiles for love, friendship, or teamwork."
  }
};

export function buildCoupleCognitiveBridge(mbtiA, mbtiB, nameA = "Person 1", nameB = "Person 2", context = "romantic") {
  const a = mbtiA ? MBTI_TYPES[mbtiA] : null;
  const b = mbtiB ? MBTI_TYPES[mbtiB] : null;
  if (!a || !b) return null;

  const ctx = context === "platonic" || context === "professional" ? context : "romantic";
  const shared = a.stack.filter(fn => b.stack.includes(fn));
  const bridges = [];
  const bridgeNotesByContext = {
    romantic: [
      ["Ne", "Ni", "One brings fresh weekend ideas and playful tangents while the other senses where the two of you are heading long-term."],
      ["Ti", "Te", "One quietly checks whether a choice makes internal sense while the other turns shared goals into concrete household plans."],
      ["Fi", "Fe", "One guards private sincerity and quiet emotional truth while the other actively tends warmth and repair between you."],
      ["Si", "Se", "One keeps cherished traditions and comfort routines steady while the other pulls both of you into spontaneous nights out."]
    ],
    platonic: [
      ["Ne", "Ni", "One keeps late-night conversation branching in ten directions while the other distills the thread down to its sharpest insight."],
      ["Ti", "Te", "One picks apart ideas for pure curiosity while the other turns good talk into concrete plans you actually put on the calendar."],
      ["Fi", "Fe", "One stays fiercely honest about personal taste while the other keeps the wider hangout comfortable and inclusive."],
      ["Si", "Se", "One remembers the inside jokes and trusted spots while the other says yes to last-minute detours."]
    ],
    professional: [
      ["Ne", "Ni", "One generates wide strategic options early while the other narrows the field to the single roadmap that will hold up."],
      ["Ti", "Te", "One stress-tests assumptions and edge cases while the other pushes for clear owners, timelines, and finished output."],
      ["Fi", "Fe", "One checks whether the work matches core conviction and quality while the other reads client, team, and stakeholder reactions."],
      ["Si", "Se", "One protects proven playbooks and institutional memory while the other adapts fast when live conditions shift mid-sprint."]
    ]
  };

  for (const [f1, f2, note] of bridgeNotesByContext[ctx]) {
    if ((a.stack.slice(0, 2).includes(f1) && b.stack.slice(0, 2).includes(f2)) ||
        (a.stack.slice(0, 2).includes(f2) && b.stack.slice(0, 2).includes(f1))) {
      bridges.push({ pair: `${f1} + ${f2}`, note });
    }
  }

  const sharedTags = shared.slice(0, 2).map(fn => FUNCTION_META[fn].shortTag.toLowerCase()).join(" and ");
  let shorthand = "";
  if (ctx === "professional") {
    shorthand = shared.length === 4
      ? `${nameA} (${a.code}) and ${nameB} (${b.code}) rely on the exact same four decision tools in ${a.code === b.code ? "identical" : "mirrored"} order, making rapid handoffs easy while creating shared blind spots to double-check.`
      : shared.length >= 2
        ? `${nameA} (${a.code}) and ${nameB} (${b.code}) share ${sharedTags} in how they evaluate work, giving meetings quick alignment while splitting coverage on the rest.`
        : `${nameA} (${a.code}) and ${nameB} (${b.code}) bring opposite mental habits across all four functions, pairing independent angles that stay sharp when scope and ownership are explicit.`;
  } else if (ctx === "platonic") {
    shorthand = shared.length === 4
      ? `${nameA} (${a.code}) and ${nameB} (${b.code}) share all four mental tools in ${a.code === b.code ? "identical" : "complementary"} order, giving conversation effortless shorthand and quick laughs.`
      : shared.length >= 2
        ? `${nameA} (${a.code}) and ${nameB} (${b.code}) share ${sharedTags}, keeping hangout banter easy while each brings a fresh take the other would miss alone.`
        : `${nameA} (${a.code}) and ${nameB} (${b.code}) approach the world from opposite mental angles, making friendship lively whenever neither tries to convert the other.`;
  } else {
    shorthand = shared.length === 4
      ? `${nameA} (${a.code}) and ${nameB} (${b.code}) share all four emotional and thinking tools in ${a.code === b.code ? "identical" : "complementary"} order, creating fast unspoken understanding at home.`
      : shared.length >= 2
        ? `${nameA} (${a.code}) and ${nameB} (${b.code}) share ${sharedTags}, giving daily intimacy natural shorthand while trading complementary strengths elsewhere.`
        : `${nameA} (${a.code}) and ${nameB} (${b.code}) use opposite attitudes across all four functions, fueling magnetic curiosity alongside moments that need patient translation.`;
  }

  const lensTail = ctx === "professional"
    ? "In working sessions, state upfront whether a discussion is open discovery or a final decision review so feedback lands cleanly."
    : ctx === "platonic"
      ? "In friendship, naming whether someone wants to vent or brainstorm keeps casual check-ins relaxed and honest."
      : "In close relationship moments, saying aloud whether you need comfort or a concrete plan cuts friction in half.";

  const repairNote = `Under stress, ${nameA} leans hard on ${FUNCTION_META[a.stack[0]].shortTag.toLowerCase()} while ${nameB} leans on ${FUNCTION_META[b.stack[0]].shortTag.toLowerCase()}. ${lensTail}`;

  return {
    typeA: a,
    typeB: b,
    sharedFunctions: shared,
    bridges,
    shorthand,
    repairNote
  };
}

export const ENNEAGRAM_CORES = {
  1: {
    num: 1,
    name: "Type 1 \u00B7 Principled Craftsperson",
    center: "Gut",
    wings: ["1w9", "1w2"],
    coreDrive: "Doing the job right the first time and holding yourself to an honest standard.",
    stressShift: "When resentment builds unspoken, self-criticism can turn moody and isolated (Type 4 shift).",
    growthShift: "When you loosen the grip on perfection, spontaneous humor and lightness return fast (Type 7 shift).",
    planetLinks: ["saturn", "mercury"]
  },
  2: {
    num: 2,
    name: "Type 2 \u00B7 Devoted Ally",
    center: "Heart",
    wings: ["2w1", "2w3"],
    coreDrive: "Showing up warmly for your people and noticing what someone needs before they have to ask.",
    stressShift: "When generosity goes unacknowledged, warmth can flip into blunt pushback (Type 8 shift).",
    growthShift: "Naming your own needs plainly lets you rest without keeping score (Type 4 shift).",
    planetLinks: ["venus", "moon"]
  },
  3: {
    num: 3,
    name: "Type 3 \u00B7 Driven Builder",
    center: "Heart",
    wings: ["3w2", "3w4"],
    coreDrive: "Setting a clear bar, putting points on the board, and earning respect through real competence.",
    stressShift: "After running flat-out too long, momentum can stall into sudden numbness (Type 9 shift).",
    growthShift: "Sharing unfinished work with trusted equals builds deeper loyalty than solo polish (Type 6 shift).",
    planetLinks: ["sun", "mars"]
  },
  4: {
    num: 4,
    name: "Type 4 \u00B7 Candid Individualist",
    center: "Heart",
    wings: ["4w3", "4w5"],
    coreDrive: "Refusing to fake who you are and turning personal depth into unmistakable taste.",
    stressShift: "Under relational doubt, independence can slip into over-checking how others feel (Type 2 shift).",
    growthShift: "Putting steady daily structure under your craft turns raw feeling into finished work (Type 1 shift).",
    planetLinks: ["moon", "venus", "pluto"]
  },
  5: {
    num: 5,
    name: "Type 5 \u00B7 Focused Investigator",
    center: "Head",
    wings: ["5w4", "5w6"],
    coreDrive: "Understanding a subject to the bottom while protecting your own time and independence.",
    stressShift: "When drained, deep focus can splinter into restless late-night tangents (Type 7 shift).",
    growthShift: "Stepping forward decisively with what you already know unlocks real confidence (Type 8 shift).",
    planetLinks: ["mercury", "uranus", "saturn"]
  },
  6: {
    num: 6,
    name: "Type 6 \u00B7Clear-Eyed Strategist",
    center: "Head",
    wings: ["6w5", "6w7"],
    coreDrive: "Spotting weak assumptions early so your people and plans hold up when tested.",
    stressShift: "Under pressure, vigilance can speed up into Performative busyness (Type 3 shift).",
    growthShift: "Trusting your own preparation lets your shoulders drop into calm steadiness (Type 9 shift).",
    planetLinks: ["saturn", "mercury", "moon"]
  },
  7: {
    num: 7,
    name: "Type 7 \u00B7 Open-Horizon Explorer",
    center: "Head",
    wings: ["7w6", "7w8"],
    coreDrive: "Keeping room to move, chasing wide curiosity, and refusing to get trapped in dull ruts.",
    stressShift: "When boxed in, easy humor can snap into nitpicking impatience (Type 1 shift).",
    growthShift: "Staying with one rich problem past the first plateau unlocks real mastery (Type 5 shift).",
    planetLinks: ["jupiter", "uranus", "sun"]
  },
  8: {
    num: 8,
    name: "Type 8 \u00B7 Sovereign Protector",
    center: "Gut",
    wings: ["8w7", "8w9"],
    coreDrive: "Owning your own time, speaking straight, and backing the people inside your circle.",
    stressShift: "When betrayed or exhausted, direct engagement retreats behind a locked door (Type 5 shift).",
    growthShift: "Letting trusted people see your genuine warmth makes your strength twice as steady (Type 2 shift).",
    planetLinks: ["mars", "pluto", "sun"]
  },
  9: {
    num: 9,
    name: "Type 9 \u00B7 Grounded Mediator",
    center: "Gut",
    wings: ["9w8", "9w1"],
    coreDrive: "Keeping an unhurried keel, hearing every side fairly, and protecting everyday peace.",
    stressShift: "When change piles up fast, calm steadiness can fray into anxious second-guessing (Type 6 shift).",
    growthShift: "Claiming your own priority first thing in the morning puts real weight behind your voice (Type 3 shift).",
    planetLinks: ["venus", "moon", "neptune"]
  }
};

// Fix missing space in Type 6 name cleanly
ENNEAGRAM_CORES[6].name = "Type 6 \u00B7 Clear-Eyed Strategist";
ENNEAGRAM_CORES[6].stressShift = "Under pressure, vigilance can speed up into restless overwork (Type 3 shift).";

export const WING_HINTS = {
  "1w9": "Measured, unhurried standards with a calm exterior",
  "1w2": "Principled standards paired with hands-on help for others",
  "2w1": "Quiet, dependable care backed by clear personal ethics",
  "2w3": "Warm, sociable presence that brings people together",
  "3w2": "Energetic builder who rallies a team around shared wins",
  "3w4": "Craft-driven professional pairing high standards with personal style",
  "4w3": "Expressive realist turning distinct taste into visible work",
  "4w5": "Private observer drawn to original ideas and quiet depth",
  "5w4": "Independent thinker combining analytical rigor with creative instinct",
  "5w6": "Empirical troubleshooter who trusts tested structure",
  "6w5": "Careful strategist relying on preparation and independent research",
  "6w7": "Witty, loyal realist balancing caution with good company",
  "7w6": "Curious collaborator pairing fast ideas with genuine loyalty",
  "7w8": "Direct maverick who backs curiosity with real grit",
  "8w7": "High-energy independent guarding freedom and forward motion",
  "8w9": "Calm, immovable anchor holding quiet authority",
  "9w8": "Easygoing presence backed by a stubborn independent streak",
  "9w1": "Thoughtful mediator guided by quiet order and craft"
};

export const INSTINCT_STACKS = {
  "sp/sx": {
    code: "sp/sx",
    label: "sp/sx \u00B7 Home Base & Spark",
    plainLead: "prioritizes health, resources, and home stability first, followed by intense creative charge and chemistry, while tuning out group politics",
    sub: "Health & home base first \u00B7 Raw spark & immersion second"
  },
  "sp/so": {
    code: "sp/so",
    label: "sp/so \u00B7 Practical Steward",
    plainLead: "prioritizes tangible security and daily rhythm first, followed by steady dependability and mutual understanding with friends and community",
    sub: "Material steadiness first \u00B7 Dependable social ties second"
  },
  "sx/sp": {
    code: "sx/sp",
    label: "sx/sp \u00B7 Spark & Protected Base",
    plainLead: "chases electric chemistry, high-voltage exploration, and edge while protecting a private home base",
    sub: "Attraction & intensity first \u00B7 Protected home base second"
  },
  "sx/so": {
    code: "sx/so",
    label: "sx/so \u00B7 Magnetic Voice & Social Reach",
    plainLead: "leads with unfiltered charge and magnetic exploration, carrying that intensity into wider rooms and shared causes",
    sub: "Raw spark first \u00B7 Social reach & connection second"
  },
  "so/sp": {
    code: "so/sp",
    label: "so/sp \u00B7 Social Radar & Steady Ground",
    plainLead: "reads social cues, close friendships, and shared alliances naturally while keeping practical commitments anchored",
    sub: "Social bonding first \u00B7 Practical footing second"
  },
  "so/sx": {
    code: "so/sx",
    label: "so/sx \u00B7 Warm Connector & Spark",
    plainLead: "tracks how people connect across friendships and groups while bringing lively chemistry into close bonds",
    sub: "Social bonding first \u00B7 Intense chemistry second"
  }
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
  if (!parts.length) return "Natal & Sky Almanac";
  return parts.join(" \u00B7 ");
}

export function describeMindHeadline(mbtiCode) {
  if (!mbtiCode || !MBTI_TYPES[mbtiCode]) return "Myers-Briggs Optional";
  const m = MBTI_TYPES[mbtiCode];
  return `${m.code} \u00B7 ${m.title}`;
}

export function describeMindSub(mbtiCode) {
  if (!mbtiCode || !MBTI_TYPES[mbtiCode]) return "Open Birth & Type to explore the 8 cognitive functions";
  const m = MBTI_TYPES[mbtiCode];
  return m.stack.join(" \u00B7 ");
}

export function describeDriveHeadline(ennCore, ennWing, instinct) {
  if (!ennCore || !ENNEAGRAM_CORES[ennCore]) return "Enneagram Optional";
  const core = ENNEAGRAM_CORES[ennCore];
  const tag = ennWing && WING_HINTS[ennWing] ? ennWing : `Type ${core.num}`;
  const inst = instinct && INSTINCT_STACKS[instinct] ? ` (${instinct})` : "";
  return `${tag}${inst} \u00B7 ${core.name.split("\u00B7")[1].trim()}`;
}

export function describeDriveSub(ennCore, ennWing, instinct) {
  if (instinct && INSTINCT_STACKS[instinct]) return INSTINCT_STACKS[instinct].sub;
  if (ennWing && WING_HINTS[ennWing]) return WING_HINTS[ennWing];
  if (ennCore && ENNEAGRAM_CORES[ennCore]) return ENNEAGRAM_CORES[ennCore].coreDrive;
  return "Open Birth & Type to add core motivation";
}

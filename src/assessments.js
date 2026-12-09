// Simplified Psychometric Scenario Assessments for Meridian:
// 1. MBTI (6 forced-choice bipolar axis + cognitive function scenarios -> Top 2 types)
// 2. Enneagram Core & Wing (4 orthogonal triad scenarios + 1 adaptive core-fear check + 1 wing check)
// 3. Instinctual Drives (4 3-zone & Luckovich scenarios scoring sp, sx, so + blind spot)
// All copy passes src/voice-guard.js (mode: "pedagogy").

import { ENNEAGRAM_CORES, INSTINCT_STACKS, MBTI_TYPES } from "./typology.js";

// ============================================================================
// 1. Myers-Briggs Bipolar & Cognitive Function Assessment (6 Questions)
// ============================================================================

export const MBTI_SCENARIOS = [
  {
    id: "m1",
    chapter: "Gathering Information",
    prompt: "Stepping into an unfamiliar problem with no guide, what pulls your attention first?",
    options: [
      {
        id: "ne",
        text: "Branching out into fresh possibilities and unusual links across separate topics.",
        weights: { Ne: 3.2, N: 2.5 }
      },
      {
        id: "ni",
        text: "Stepping back until the scattered clues settle into one long-range direction.",
        weights: { Ni: 3.2, N: 2.5 }
      },
      {
        id: "se",
        text: "Testing the real setup with your own hands and watching what responds right now.",
        weights: { Se: 3.2, S: 2.5 }
      },
      {
        id: "si",
        text: "Checking concrete facts and comparing against what proved reliable last time.",
        weights: { Si: 3.2, S: 2.5 }
      }
    ]
  },
  {
    id: "m2",
    chapter: "Spotting Drift",
    prompt: "Midway through a group project, what makes you notice first that a plan is slipping?",
    options: [
      {
        id: "ne",
        text: "A surprise angle exposes a smarter path nobody in the room explored yet.",
        weights: { Ne: 3.2, N: 2.5 }
      },
      {
        id: "ni",
        text: "A quiet sense that the current arc leads into a bottleneck months ahead.",
        weights: { Ni: 3.2, N: 2.5 }
      },
      {
        id: "se",
        text: "Immediate pace, tone, or physical friction right in front of you shows people stalling.",
        weights: { Se: 3.2, S: 2.5 }
      },
      {
        id: "si",
        text: "Specific benchmarks, promises, or craft details drifted from the steady baseline.",
        weights: { Si: 3.2, S: 2.5 }
      }
    ]
  },
  {
    id: "m3",
    chapter: "Weighing Decisions",
    prompt: "When you have to make a tough call before every fact is settled, which inner test settles it?",
    options: [
      {
        id: "ti",
        text: "Testing the underlying logic from first principles to see if any premise leaks.",
        weights: { Ti: 3.2, T: 2.5 }
      },
      {
        id: "te",
        text: "Weighing clear cause, cost, and which option delivers a measurable result on time.",
        weights: { Te: 3.2, T: 2.5 }
      },
      {
        id: "fi",
        text: "Checking quiet personal conscience to be sure you can stand behind it honestly.",
        weights: { Fi: 3.2, F: 2.5 }
      },
      {
        id: "fe",
        text: "Reading how the call lands on everyone involved so mutual trust stays intact.",
        weights: { Fe: 3.2, F: 2.5 }
      }
    ]
  },
  {
    id: "m4",
    chapter: "Handling Friction",
    prompt: "During a tense debate with smart people you respect, what wears on you fastest?",
    options: [
      {
        id: "ti",
        text: "Fuzzy buzzwords or sloppy claims that fall apart under one direct question.",
        weights: { Ti: 3.2, T: 2.5 }
      },
      {
        id: "te",
        text: "Circling in abstract talk without naming an owner, deadline, or next milestone.",
        weights: { Te: 3.2, T: 2.5 }
      },
      {
        id: "fi",
        text: "Faking enthusiasm for group harmony when private conviction points another way.",
        weights: { Fi: 3.2, F: 2.5 }
      },
      {
        id: "fe",
        text: "Scoring sharp points while ignoring the tension building across the room.",
        weights: { Fe: 3.2, F: 2.5 }
      }
    ]
  },
  {
    id: "m5",
    chapter: "Mental Energy",
    prompt: "After a demanding day, how does your mind naturally reset and sort out its best thoughts?",
    options: [
      {
        id: "e",
        text: "Initiating outward motion: talking ideas through aloud, trading sparks, and engaging live rooms.",
        weights: { E: 4.5 }
      },
      {
        id: "i",
        text: "Containing energy privately: stepping into quiet solitude to reflect before sharing finished thoughts.",
        weights: { I: 4.5 }
      }
    ]
  },
  {
    id: "m6",
    chapter: "Everyday Rhythm",
    prompt: "When an open week lies ahead of you, which working style feels most natural?",
    options: [
      {
        id: "j",
        text: "Settling decisions early, locking clear structure, and finishing open loops ahead of time.",
        weights: { J: 4.5 }
      },
      {
        id: "p",
        text: "Keeping plans adaptive and open-ended so fresh discoveries can reshape your route midstream.",
        weights: { P: 4.5 }
      }
    ]
  }
];

export function scoreMbtiAssessment(answers = {}) {
  const fnScores = { Ni: 0, Ne: 0, Si: 0, Se: 0, Ti: 0, Te: 0, Fi: 0, Fe: 0 };
  const dichotomyScores = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };

  for (const q of MBTI_SCENARIOS) {
    const pickedId = answers[q.id];
    if (!pickedId) continue;
    const opt = q.options.find(o => o.id === pickedId);
    if (!opt) continue;
    for (const [k, w] of Object.entries(opt.weights)) {
      if (k in fnScores) fnScores[k] += w;
      if (k in dichotomyScores) dichotomyScores[k] += w;
    }
  }

  const rankedTypes = Object.values(MBTI_TYPES)
    .map(t => {
      const [L0, L1, L2, L3] = t.code.split("");
      const [dom, aux] = t.stack;
      const score =
        dichotomyScores[L0] +
        dichotomyScores[L1] +
        dichotomyScores[L2] +
        dichotomyScores[L3] +
        1.4 * fnScores[dom] +
        1.1 * fnScores[aux];
      return {
        ...t,
        score: Math.round(score * 100) / 100
      };
    })
    .sort((a, b) => b.score - a.score);

  const topMatch = rankedTypes[0] || MBTI_TYPES.ENTP;
  const runnerUp = rankedTypes[1] || MBTI_TYPES.INTP;
  return {
    topMatch,
    runnerUp,
    rankedTypes,
    functionScores: fnScores,
    dichotomyScores,
    confidenceDelta: Math.round((topMatch.score - runnerUp.score) * 100) / 100
  };
}

// ============================================================================
// 2. Enneagram Core (4 Orthogonal Triads + Adaptive Core Fear) & 1 Wing Check
// ============================================================================

export const ENNEAGRAM_CORE_SCENARIOS = [
  {
    id: "e1",
    chapter: "Intelligence Center",
    prompt: "When an unexpected snag hits, where does your first reaction register before words catch up?",
    options: [
      { id: "gut", text: "A direct bodily push around boundaries, fairness, or getting things settled straight away.", add: { 8: 2.6, 9: 2.6, 1: 2.6 } },
      { id: "heart", text: "Immediate awareness of connection, recognition, sincerity, or how you stand with people.", add: { 2: 2.6, 3: 2.6, 4: 2.6 } },
      { id: "head", text: "Rapid mental scanning: gathering answers, spotting risks, or opening room to maneuver.", add: { 5: 2.6, 6: 2.6, 7: 2.6 } }
    ]
  },
  {
    id: "e2",
    chapter: "Coping Under Frustration",
    prompt: "When a plan you care about breaks at a bad hour, what is your immediate emotional move?",
    options: [
      { id: "comp", text: "Set feelings aside temporarily, isolate objective facts, and solve the breakdown calmly.", add: { 1: 2.5, 3: 2.5, 5: 2.5 } },
      { id: "pos", text: "Steady the mood, highlight what still works, and pivot toward an upbeat fix.", add: { 2: 2.5, 7: 2.5, 9: 2.5 } },
      { id: "react", text: "Name the friction candidly right away and test who is being honest about real stakes.", add: { 4: 2.5, 6: 2.5, 8: 2.5 } }
    ]
  },
  {
    id: "e3",
    chapter: "Relational Stance",
    prompt: "Walking into an unstructured room where nobody has moved yet, how do you orient yourself?",
    options: [
      { id: "assertive", text: "Step straight forward, claim momentum, and push events into motion yourself.", add: { 3: 2.4, 7: 2.4, 8: 2.4 } },
      { id: "dutiful", text: "Spot what needs handling so commitments stay fair and nobody gets left stranded.", add: { 1: 2.4, 2: 2.4, 6: 2.4 } },
      { id: "withdrawn", text: "Guard quiet inner space first and observe from an angle before spending your focus.", add: { 4: 2.4, 5: 2.4, 9: 2.4 } }
    ]
  },
  {
    id: "e4",
    chapter: "Core Expectation",
    prompt: "Under ordinary weeks, which underlying tension wears on your patience most steadily?",
    options: [
      { id: "frust", text: "Measuring real life against an ideal standard and noticing where reality falls short.", add: { 1: 2.7, 4: 2.7, 7: 2.7 } },
      { id: "reject", text: "Feeling cornered into needing someone, preferring to stay indispensable or self-contained.", add: { 2: 2.7, 5: 2.7, 8: 2.7 } },
      { id: "attach", text: "Working hard to stay aligned with trusted people, reliable footing, or proven expectations.", add: { 3: 2.7, 6: 2.7, 9: 2.7 } }
    ]
  }
];

export const ENNEAGRAM_CORE_FEAR_PROMPTS = {
  1: "Core concern: cutting corners or being flawed, driving strict integrity and personal correction.",
  2: "Core concern: being unwanted or unappreciated, driving warm attentiveness to what others need.",
  3: "Core concern: failing to matter or looking incompetent, driving visible achievement and focus.",
  4: "Core concern: lacking personal significance, driving fierce authenticity and unfiltered taste.",
  5: "Core concern: being overwhelmed or helpless, driving private mastery and self-reliance.",
  6: "Core concern: being blindsided without support, driving skepticism, testing, and loyal backup.",
  7: "Core concern: feeling trapped in pain or dull limitation, driving wide options and fast forward motion.",
  8: "Core concern: being controlled or betrayed, driving blunt autonomy and protecting your circle.",
  9: "Core concern: losing connection through conflict, driving steady calm and keeping everyday peace."
};

export function buildEnneagramTiebreakerQuestion(rankedCores = []) {
  const candidates = rankedCores.slice(0, 3).map(c => Number(c.num)).filter(n => n >= 1 && n <= 9);
  const fallback = [5, 6, 9];
  while (candidates.length < 3) {
    const next = fallback.find(n => !candidates.includes(n));
    if (!next) break;
    candidates.push(next);
  }
  return {
    id: "e5",
    chapter: "Core Motivation Check",
    prompt: "Which deeper protective rule feels closest to the engine running underneath your habits?",
    options: candidates.map(num => ({
      id: `core_${num}`,
      coreNum: num,
      text: ENNEAGRAM_CORE_FEAR_PROMPTS[num]
    }))
  };
}

export const ENNEAGRAM_WING_SCENARIOS = {
  1: [
    {
      id: "w1_1",
      prompt: "When you hold yourself to a high standard on important work, which accent fits closer?",
      options: [
        { wing: "1w9", text: "1w9: Measured, patient, and low-key, cleaning up flaws quietly on your own." },
        { wing: "1w2", text: "1w2: Warm, engaged, and hands-on, coaching people forward alongside the craft." },
        { wing: "", text: "Balanced between both accents." }
      ]
    }
  ],
  2: [
    {
      id: "w2_1",
      prompt: "How does your warmth show up around friends and close collaborators?",
      options: [
        { wing: "2w1", text: "2w1: Quiet, principled dependability behind the scenes without seeking applause." },
        { wing: "2w3", text: "2w3: Upbeat, sociable energy that brings groups together and lifts the room." },
        { wing: "", text: "Balanced between both accents." }
      ]
    }
  ],
  3: [
    {
      id: "w3_1",
      prompt: "What drives your pride in finished work most strongly?",
      options: [
        { wing: "3w2", text: "3w2: Shared wins with loyal allies and bringing momentum to a team." },
        { wing: "3w4", text: "3w4: Distinct craft, original taste, and work bearing your personal signature." },
        { wing: "", text: "Balanced between both accents." }
      ]
    }
  ],
  4: [
    {
      id: "w4_1",
      prompt: "How do you channel personal taste and individuality in everyday life?",
      options: [
        { wing: "4w3", text: "4w3: Turning distinct perspective into visible craft and lively expression." },
        { wing: "4w5", text: "4w5: Quiet, independent observation, digging deep into ideas away from crowds." },
        { wing: "", text: "Balanced between both accents." }
      ]
    }
  ],
  5: [
    {
      id: "w5_1",
      prompt: "When you immerse yourself deeply in mastering a subject, what pulls you most?",
      options: [
        { wing: "5w4", text: "5w4: Original synthesis, personal creative voice, and unconventional questions." },
        { wing: "5w6", text: "5w6: Empirical rigor, tested structure, and knowledge that holds under scrutiny." },
        { wing: "", text: "Balanced between both accents." }
      ]
    }
  ],
  6: [
    {
      id: "w6_1",
      prompt: "How do you test plans and spot risks ahead of time?",
      options: [
        { wing: "6w5", text: "6w5: Independent research, dry skepticism, and thorough quiet preparation." },
        { wing: "6w7", text: "6w7: Quick banter, testing ideas aloud with trusted friends, and keeping humor alive." },
        { wing: "", text: "Balanced between both accents." }
      ]
    }
  ],
  7: [
    {
      id: "w7_1",
      prompt: "What flavor characterizes your curiosity and forward energy?",
      options: [
        { wing: "7w6", text: "7w6: Collaborative, warm, and loyal, bringing bright ideas straight to your crew." },
        { wing: "7w8", text: "7w8: Bold, direct, and self-sufficient, backing curiosity with unapologetic grit." },
        { wing: "", text: "Balanced between both accents." }
      ]
    }
  ],
  8: [
    {
      id: "w8_1",
      prompt: "How does your independence show up on an ordinary Tuesday?",
      options: [
        { wing: "8w7", text: "8w7: High-energy, fast-moving, and entrepreneurial, chasing bold autonomy." },
        { wing: "8w9", text: "8w9: Calm, unhurried, and immovable, speaking only when a real boundary needs holding." },
        { wing: "", text: "Balanced between both accents." }
      ]
    }
  ],
  9: [
    {
      id: "w9_1",
      prompt: "Beneath an easygoing surface, what holds your spine straight?",
      options: [
        { wing: "9w8", text: "9w8: A stubborn independent streak that quietly digs its heels in whenever pushed." },
        { wing: "9w1", text: "9w1: A thoughtful sense of order, fair craft, and wanting things settled cleanly." },
        { wing: "", text: "Balanced between both accents." }
      ]
    }
  ]
};

export function scoreEnneagramCore(answers = {}) {
  const scores = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
  const e4Hits = new Set();
  const e1Hits = new Set();

  for (const q of ENNEAGRAM_CORE_SCENARIOS) {
    const pickedId = answers[q.id];
    if (!pickedId) continue;
    const opt = q.options.find(o => o.id === pickedId);
    if (!opt || !opt.add) continue;
    for (const [coreStr, pts] of Object.entries(opt.add)) {
      const k = Number(coreStr);
      if (k in scores) {
        scores[k] += pts;
        if (q.id === "e4") e4Hits.add(k);
        if (q.id === "e1") e1Hits.add(k);
      }
    }
  }

  const e5Match = typeof answers.e5 === "string" ? answers.e5.match(/^core_([1-9])$/) : null;
  if (e5Match) {
    const pickedCore = Number(e5Match[1]);
    scores[pickedCore] += 3.2;
  }

  const rankedCores = Object.values(ENNEAGRAM_CORES)
    .map(c => ({ ...c, score: Math.round(scores[c.num] * 100) / 100 }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const e4Diff = Number(e4Hits.has(b.num)) - Number(e4Hits.has(a.num));
      if (e4Diff !== 0) return e4Diff;
      const e1Diff = Number(e1Hits.has(b.num)) - Number(e1Hits.has(a.num));
      if (e1Diff !== 0) return e1Diff;
      return a.num - b.num;
    });

  return {
    topCore: rankedCores[0],
    runnerUpCore: rankedCores[1],
    rankedCores,
    scoresByType: scores
  };
}

export function scoreEnneagramWing(coreNum, wingAnswers = {}) {
  const qs = ENNEAGRAM_WING_SCENARIOS[Number(coreNum)] || [];
  const core = ENNEAGRAM_CORES[Number(coreNum)];
  if (!core || !qs.length) return { wing: "", isBalanced: true, options: [] };

  const counts = {};
  for (const w of core.wings) counts[w] = 0;
  let balancedVotes = 0;

  for (const q of qs) {
    const picked = wingAnswers[q.id];
    if (picked === undefined || picked === null) continue;
    if (picked === "") balancedVotes++;
    else if (picked in counts) counts[picked]++;
  }

  const [wA, wB] = core.wings;
  if (balancedVotes > 0 && counts[wA] === 0 && counts[wB] === 0) {
    return { wing: "", isBalanced: true, options: core.wings };
  }
  if (counts[wA] === counts[wB]) {
    return { wing: "", isBalanced: true, options: core.wings };
  }
  return {
    wing: counts[wA] > counts[wB] ? wA : wB,
    isBalanced: false,
    options: core.wings
  };
}

// ============================================================================
// 3. Instinctual Drives Assessment (4 Questions: 3-Zone & Luckovich)
// ============================================================================

export const INSTINCT_SCENARIOS = [
  {
    id: "i1",
    chapter: "First Survival Alarm",
    prompt: "When an ordinary week tilts out of balance, which alarm goes off inside you first?",
    options: [
      { id: "sp", text: "Physical tension or uneasiness until sleep, health, finances, and home basics feel solid.", weights: { sp: 2.8 } },
      { id: "so", text: "Unsettled group tension, feeling out of the loop, or distance with trusted friends.", weights: { so: 2.8 } },
      { id: "sx", text: "Restless flatness and boredom because life feels predictable and short on electric spark.", weights: { sx: 2.8 } }
    ]
  },
  {
    id: "i2",
    chapter: "Natural Attention",
    prompt: "Walking into a lively room or new project, what does your radar track automatically?",
    options: [
      { id: "sp", text: "Comfort, pacing your physical energy, and whether practical resources are well handled.", weights: { sp: 2.5 } },
      { id: "so", text: "Subtle body language, group mood, and how people naturally fit or contribute together.", weights: { so: 2.5 } },
      { id: "sx", text: "Who or what carries magnetic charge, intense curiosity, and an unfiltered edge.", weights: { sx: 2.5 } }
    ]
  },
  {
    id: "i3",
    chapter: "Close Bonds",
    prompt: "In your closest relationships, what makes the connection feel alive and trustworthy?",
    options: [
      { id: "sp", text: "Steady daily rhythm, sharing home stewardship, and keeping practical promises quietly.", weights: { sp: 2.3 } },
      { id: "so", text: "Mutual understanding, backing each other in public, and welcoming shared friends.", weights: { so: 2.3 } },
      { id: "sx", text: "Raw candor, playful provocation, and high-voltage mutual fascination.", weights: { sx: 2.3 } }
    ]
  },
  {
    id: "i4",
    chapter: "Blind Spot",
    prompt: "Which area slips furthest off your radar until someone else reminds you?",
    options: [
      { id: "blind_sp", text: "Pacing sleep, stocking basics, and routine upkeep when an absorbing pursuit takes over.", weights: { sp: -2.6, so: 0.7, sx: 0.7 } },
      { id: "blind_so", text: "Keeping up with group threads, networking events, and subtle social expectations.", weights: { so: -2.6, sp: 0.7, sx: 0.7 } },
      { id: "blind_sx", text: "Chasing raw intensity or dropping steady equilibrium for high-heat immersion.", weights: { sx: -2.6, sp: 0.7, so: 0.7 } }
    ]
  }
];

export function scoreInstinctAssessment(answers = {}) {
  const scores = { sp: 0, sx: 0, so: 0 };
  for (const q of INSTINCT_SCENARIOS) {
    const pickedId = answers[q.id];
    if (!pickedId) continue;
    const opt = q.options.find(o => o.id === pickedId);
    if (!opt) continue;
    for (const [k, w] of Object.entries(opt.weights)) {
      if (k in scores) scores[k] += w;
    }
  }

  const ordered = Object.keys(scores).sort((a, b) => scores[b] - scores[a]);
  const [dom, aux, blind] = ordered;
  const stackCode = `${dom}/${aux}`;
  const runnerUpCode = scores[dom] - scores[aux] <= scores[aux] - scores[blind] ? `${aux}/${dom}` : `${dom}/${blind}`;

  return {
    topStack: INSTINCT_STACKS[stackCode] || INSTINCT_STACKS["sp/sx"],
    runnerUpStack: INSTINCT_STACKS[runnerUpCode] || INSTINCT_STACKS["sp/so"],
    blindSpot: blind,
    scores
  };
}

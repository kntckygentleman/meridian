// Concrete Layperson Psychometric Scenario Assessments for Meridian:
// 1. MBTI (8 base binary scenes + up to 4 adaptive tiebreakers -> 8 to 12 questions, 0 axis ties)
// 2. Enneagram Core & Wing (6 canonical triad scenes + conditional inner-drive tiebreaker + 1 wing scene -> 7 to 8 questions)
// 3. Instinctual Drives (5 Most/Least everyday ranking cards -> sp, sx, so + blind spot)
// All copy passes src/voice-guard.js (mode: "pedagogy").

import { ENNEAGRAM_CORES, INSTINCT_STACKS, MBTI_TYPES } from "./typology.js";

// ============================================================================
// 1. Myers-Briggs Adaptive Binary Scenario Assessment (8 Base + 4 Tiebreakers)
// ============================================================================

export const MBTI_SCENARIOS = [
  {
    id: "m1",
    axis: "EI",
    chapter: "Friday Evening",
    prompt: "After a busy week that went well, which Friday plan actually recharges you?",
    options: [
      { id: "e", text: "Meet friends for dinner and talk through the week.", weights: { E: 3.0 } },
      { id: "i", text: "Stay home alone with zero obligation to talk.", weights: { I: 3.0 } }
    ]
  },
  {
    id: "m2",
    axis: "EI",
    chapter: "Big News",
    prompt: "You get a surprise job offer out of state. What happens in the first hour?",
    options: [
      { id: "i", text: "Keep it quiet at first to sort out your own thoughts.", weights: { I: 3.0 } },
      { id: "e", text: "Call close people right away to think it out aloud.", weights: { E: 3.0 } }
    ]
  },
  {
    id: "m3",
    axis: "SN",
    chapter: "Cooking Class",
    prompt: "You take a Saturday class for a brand-new dish. Which teacher clicks faster?",
    options: [
      { id: "s", text: "Shows exact cuts, heat levels, and timing step by step.", weights: { S: 3.0 } },
      { id: "n", text: "Explains why flavor ratios work so you can improvise freely.", weights: { N: 3.0 } }
    ]
  },
  {
    id: "m4",
    axis: "SN",
    chapter: "Empty Storefront",
    prompt: "You pass an old neighborhood storefront gutted by new owners. Where does your mind go?",
    options: [
      { id: "n", text: "What the block needs next and how the whole street will shift.", weights: { N: 3.0 } },
      { id: "s", text: "The old shop's exact layout and the concrete build happening right now.", weights: { S: 3.0 } }
    ]
  },
  {
    id: "m5",
    axis: "TF",
    chapter: "Friend's Draft",
    prompt: "A friend asks for feedback on a resume with a glaring error. How do you start?",
    options: [
      { id: "t", text: "Point out what hurts their chances and give direct fixes right away.", weights: { T: 3.0 } },
      { id: "f", text: "Lead with what works so the fix lands without crushing their confidence.", weights: { F: 3.0 } }
    ]
  },
  {
    id: "m6",
    axis: "TF",
    chapter: "Choosing an Apartment",
    prompt: "You are torn between two apartments with the same rent. What settles your vote?",
    options: [
      { id: "f", text: "Trust which space feels genuinely warm, livable, and right for your daily mood.", weights: { F: 3.0 } },
      { id: "t", text: "Compare commute minutes, layout trade-offs, and monthly utility numbers side by side.", weights: { T: 3.0 } }
    ]
  },
  {
    id: "m7",
    axis: "JP",
    chapter: "Four-Day Trip",
    prompt: "You book a four-day trip to a new city. How do you plan the days?",
    options: [
      { id: "j", text: "Set reservations and a daily route ahead so time stays smooth.", weights: { J: 3.0 } },
      { id: "p", text: "Book a room and decide each morning based on mood.", weights: { P: 3.0 } }
    ]
  },
  {
    id: "m8",
    axis: "JP",
    chapter: "Sunny Patio Text",
    prompt: "Saturday chores sit unfinished when friends text from a sunny patio. What wins?",
    options: [
      { id: "p", text: "Head out now and finish chores in a Sunday burst.", weights: { P: 3.0 } },
      { id: "j", text: "Finish the list first so chores do not nag later.", weights: { J: 3.0 } }
    ]
  },
  {
    id: "m9",
    axis: "EI",
    tiebreakAxis: "EI",
    chapter: "Group Brainstorm",
    prompt: "A group is picking a name or theme around a table. How do your best ideas land?",
    options: [
      { id: "i", text: "Think quietly first, then share one finished idea.", weights: { I: 3.0 } },
      { id: "e", text: "Bounce rough ideas back and forth out loud.", weights: { E: 3.0 } }
    ]
  },
  {
    id: "m10",
    axis: "SN",
    tiebreakAxis: "SN",
    chapter: "Dead Internet",
    prompt: "Your home internet drops twenty minutes before a call. What is your first instinct?",
    options: [
      { id: "s", text: "Check physical cords and lights, or repeat the exact fix from last time.", weights: { S: 3.0 } },
      { id: "n", text: "Step back to deduce the hidden root cause or map a fresh workaround.", weights: { N: 3.0 } }
    ]
  },
  {
    id: "m11",
    axis: "TF",
    tiebreakAxis: "TF",
    chapter: "Commute Phone Call",
    prompt: "A friend calls frustrated because their boss dumped an unfair Friday deadline. What comes first?",
    options: [
      { id: "t", text: "Sort out what to cut, push back, or hand off.", weights: { T: 3.0 } },
      { id: "f", text: "Let them vent how unfair it is before giving advice.", weights: { F: 3.0 } }
    ]
  },
  {
    id: "m12",
    axis: "JP",
    tiebreakAxis: "JP",
    chapter: "Five-Day Project",
    prompt: "A personal project is due in five days. When do you hit full speed?",
    options: [
      { id: "j", text: "Steady chunks early so it wraps up before the final day.", weights: { J: 3.0 } },
      { id: "p", text: "Explore angles loosely, then finish fast under deadline energy.", weights: { P: 3.0 } }
    ]
  }
];

export function getActiveMbtiScenarios(answers = {}) {
  const baseQs = MBTI_SCENARIOS.filter(q => !q.tiebreakAxis);
  const tieQs = MBTI_SCENARIOS.filter(q => Boolean(q.tiebreakAxis));
  const active = [...baseQs];

  for (const tq of tieQs) {
    const pair = baseQs.filter(q => q.axis === tq.tiebreakAxis);
    if (pair.length === 2) {
      const a1 = answers[pair[0].id];
      const a2 = answers[pair[1].id];
      if (a1 && a2 && a1 !== a2) {
        active.push(tq);
      }
    }
  }
  return active;
}

export function scoreMbtiAssessment(answers = {}) {
  const dichotomyScores = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };
  const activeScenarios = getActiveMbtiScenarios(answers);

  for (const q of activeScenarios) {
    const pickedId = answers[q.id];
    if (!pickedId) continue;
    const opt = q.options.find(o => o.id === pickedId);
    if (!opt) continue;
    for (const [k, w] of Object.entries(opt.weights)) {
      if (k in dichotomyScores) dichotomyScores[k] += w;
    }
  }

  const axisDefs = [
    { axis: "EI", left: "E", right: "I", leftLabel: "Outward", rightLabel: "Inward", pairLabel: "Outward vs. Inward" },
    { axis: "SN", left: "S", right: "N", leftLabel: "Concrete Details", rightLabel: "Big-Picture Patterns", pairLabel: "Details vs. Patterns" },
    { axis: "TF", left: "T", right: "F", leftLabel: "Logic First", rightLabel: "People First", pairLabel: "Logic vs. People" },
    { axis: "JP", left: "J", right: "P", leftLabel: "Settled Plans", rightLabel: "Open Plans", pairLabel: "Settled vs. Open Plans" }
  ];

  const axisBreakdown = axisDefs.map(def => {
    const ls = Math.round(dichotomyScores[def.left] * 100) / 100;
    const rs = Math.round(dichotomyScores[def.right] * 100) / 100;
    const winner = ls >= rs ? def.left : def.right;
    const loser = winner === def.left ? def.right : def.left;
    const winScore = Math.max(ls, rs);
    const loseScore = Math.min(ls, rs);
    const margin = Math.round((winScore - loseScore) * 100) / 100;
    const isClose = loseScore > 0;
    return {
      axis: def.axis,
      left: def.left,
      right: def.right,
      winner,
      loser,
      winnerLabel: winner === def.left ? def.leftLabel : def.rightLabel,
      pairLabel: def.pairLabel,
      winScore,
      loseScore,
      margin,
      isClose
    };
  });

  const narrowAxes = axisBreakdown
    .filter(a => a.isClose)
    .sort((a, b) => a.margin - b.margin);

  const rankedTypes = Object.values(MBTI_TYPES)
    .map(t => {
      const [L0, L1, L2, L3] = t.code.split("");
      const score = dichotomyScores[L0] + dichotomyScores[L1] + dichotomyScores[L2] + dichotomyScores[L3];
      return {
        ...t,
        score: Math.round(score * 100) / 100
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.code.localeCompare(b.code);
    });

  const topMatch = rankedTypes[0] || MBTI_TYPES.ENTP;
  const hasCloseRunnerUp = narrowAxes.length > 0;
  let runnerUp = null;
  if (hasCloseRunnerUp) {
    const narrowest = narrowAxes[0];
    const axisIdx = { EI: 0, SN: 1, TF: 2, JP: 3 }[narrowest.axis];
    const curLetter = topMatch.code[axisIdx];
    const flipLetter = curLetter === narrowest.left ? narrowest.right : narrowest.left;
    const flipCode = topMatch.code.slice(0, axisIdx) + flipLetter + topMatch.code.slice(axisIdx + 1);
    runnerUp = rankedTypes.find(t => t.code === flipCode) || rankedTypes.find(t => t.code !== topMatch.code) || null;
  }
  const nextScore = runnerUp ? runnerUp.score : (rankedTypes[1]?.score ?? 0);
  const confidenceDelta = Math.round((topMatch.score - nextScore) * 100) / 100;
  return {
    topMatch,
    runnerUp,
    hasCloseRunnerUp,
    axisBreakdown,
    narrowAxes,
    rankedTypes,
    dichotomyScores,
    confidenceDelta,
    isTie: confidenceDelta === 0
  };
}

// ============================================================================
// 2. Enneagram Core (6 Canonical Triad Scenes + Conditional Inner Drive) & 1 Wing Check
// ============================================================================

export const ENNEAGRAM_TIEBREAKER_ID = "e_tie";
export const ENNEAGRAM_CLEAR_LEAD_MARGIN = 5.0;

export const ENNEAGRAM_CORE_SCENARIOS = [
  {
    id: "e1",
    chapter: "Canceled Flight",
    triad: "harmonic",
    tiePriority: 1,
    prompt: "Your evening flight cancels at the gate with a huge line. What is your first move?",
    options: [
      { id: "comp", text: "Step aside and calmly rebook flights and hotels on your phone.", add: { 1: 2.5, 3: 2.5, 5: 2.5 } },
      { id: "pos", text: "Keep spirits light, grab coffee, and make the extra night pleasant.", add: { 2: 2.5, 7: 2.5, 9: 2.5 } },
      { id: "react", text: "Call out the mess plainly and press staff for straight answers.", add: { 4: 2.5, 6: 2.5, 8: 2.5 } }
    ]
  },
  {
    id: "e2",
    chapter: "Damaged Delivery",
    triad: "harmonic",
    tiePriority: 1,
    prompt: "A costly delivery arrives damaged right before guests come over. What happens first?",
    options: [
      { id: "pos", text: "Laugh it off and improvise an easy workaround so nobody stresses.", add: { 2: 2.5, 7: 2.5, 9: 2.5 } },
      { id: "react", text: "Voice real frustration right away and demand the company make it right.", add: { 4: 2.5, 6: 2.5, 8: 2.5 } },
      { id: "comp", text: "Set feelings aside, inspect the damage, and arrange the replacement methodically.", add: { 1: 2.5, 3: 2.5, 5: 2.5 } }
    ]
  },
  {
    id: "e3",
    chapter: "Group Cabin Arrival",
    triad: "hornevian",
    tiePriority: 0,
    prompt: "Six friends reach a weekend cabin with bags on the floor and no dinner plan. What do you do?",
    options: [
      { id: "assertive", text: "Jump in to pitch tonight's plan and get everyone moving.", add: { 3: 2.5, 7: 2.5, 8: 2.5 } },
      { id: "dutiful", text: "Put groceries away and make sure rooms get split fairly.", add: { 1: 2.5, 2: 2.5, 6: 2.5 } },
      { id: "withdrawn", text: "Take five quiet minutes alone before joining the main room.", add: { 4: 2.5, 5: 2.5, 9: 2.5 } }
    ]
  },
  {
    id: "e4",
    chapter: "Stalled Group Project",
    triad: "hornevian",
    tiePriority: 0,
    prompt: "A volunteer project stalls because nobody wants the awkward next step. How do you respond?",
    options: [
      { id: "withdrawn", text: "Step back to recharge and work quietly on your own piece.", add: { 4: 2.5, 5: 2.5, 9: 2.5 } },
      { id: "assertive", text: "Take the lead immediately and push the project back into motion.", add: { 3: 2.5, 7: 2.5, 8: 2.5 } },
      { id: "dutiful", text: "Pick up the neglected duty so promises to the group hold.", add: { 1: 2.5, 2: 2.5, 6: 2.5 } }
    ]
  },
  {
    id: "e5",
    chapter: "First Week Somewhere New",
    triad: "center",
    tiePriority: 2,
    prompt: "During your first week in a new workplace or club, what grabs your attention first?",
    options: [
      { id: "gut", text: "Whether people respect basic fairness, boundaries, and steady ground.", add: { 1: 2.5, 8: 2.5, 9: 2.5 } },
      { id: "heart", text: "How people respond to you and whether your effort truly lands.", add: { 2: 2.5, 3: 2.5, 4: 2.5 } },
      { id: "head", text: "How the place actually works, what risks hide, and room to explore.", add: { 5: 2.5, 6: 2.5, 7: 2.5 } }
    ]
  },
  {
    id: "e6",
    chapter: "Public Mistake",
    triad: "center",
    tiePriority: 2,
    prompt: "You send a group message and spot a mistake five minutes later. What hits first?",
    options: [
      { id: "heart", text: "A sharp sting about how you looked to people who matter.", add: { 2: 2.5, 3: 2.5, 4: 2.5 } },
      { id: "head", text: "Fast mental scanning of what fallout might follow and ways around it.", add: { 5: 2.5, 6: 2.5, 7: 2.5 } },
      { id: "gut", text: "Tight physical frustration in your stomach until the error gets fixed.", add: { 1: 2.5, 8: 2.5, 9: 2.5 } }
    ]
  }
];

export const ENNEAGRAM_CORE_FEAR_PROMPTS = {
  1: "I spot mistakes immediately and feel a nagging inner duty to set things right.",
  2: "I show up for people before they ask, and it stings when nobody notices or checks on me.",
  3: "Sitting idle with nothing to show makes me restless; I feel steadiest hitting clear wins.",
  4: "I hate faking cheerfulness or blending in; I need my life and feelings to stay real.",
  5: "When demands pile up, I close the door to protect my energy and figure things out solo.",
  6: "Even when plans look smooth, I scan for hidden snags so my people have solid backup.",
  7: "Routine ruts drain me fast, so I keep fresh ideas and open options lined up ahead.",
  8: "I refuse to be controlled or watch people get pushed around; I confront friction straight on.",
  9: "Sharp tension wears me out fast, so I often set my own preference aside to keep peace."
};

export function needsEnneagramTiebreaker(coreRes) {
  if (!coreRes || !coreRes.topCore || !coreRes.runnerUpCore) return true;
  return (coreRes.topCore.score - coreRes.runnerUpCore.score) < ENNEAGRAM_CLEAR_LEAD_MARGIN;
}

export function buildEnneagramTiebreakerQuestion(rankedCores = []) {
  const candidates = rankedCores.slice(0, 3).map(c => Number(c.num)).filter(n => n >= 1 && n <= 9);
  const fallback = [5, 6, 9];
  while (candidates.length < 3) {
    const next = fallback.find(n => !candidates.includes(n));
    if (!next) break;
    candidates.push(next);
  }
  return {
    id: ENNEAGRAM_TIEBREAKER_ID,
    chapter: "Confirm Your Core Drive",
    prompt: "Your scenes were close. Which behind-closed-doors pattern feels most true for you?",
    whyHint: "Your choice breaks the tie before the final style question.",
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
      prompt: "You walk into a messy shared kitchen or folder. How do you handle it?",
      options: [
        { wing: "1w9", text: "Fix it quietly yourself without a speech, preferring calm over drama." },
        { wing: "1w2", text: "Clean up alongside others while warmly showing them a better routine." },
        { wing: "", text: "An even mix of fixing it solo and coaching people directly." }
      ]
    }
  ],
  2: [
    {
      id: "w2_1",
      prompt: "A close friend is overwhelmed before hosting family. How do you pitch in?",
      options: [
        { wing: "2w1", text: "Handle quiet errands and behind-the-scenes prep without wanting applause." },
        { wing: "2w3", text: "Bring upbeat energy through the door and help host the room warmly." },
        { wing: "", text: "Both come equally naturally depending on what is needed." }
      ]
    }
  ],
  3: [
    {
      id: "w3_1",
      prompt: "You wrap up a demanding project that goes great. What feels best?",
      options: [
        { wing: "3w2", text: "Celebrating with the team you rallied and sharing genuine warmth." },
        { wing: "3w4", text: "Knowing the finished work has unmistakable craft and personal taste." },
        { wing: "", text: "Both hit home equally depending on the project." }
      ]
    }
  ],
  4: [
    {
      id: "w4_1",
      prompt: "You spend a weekend absorbed in writing, music, or redesigning a room. What next?",
      options: [
        { wing: "4w3", text: "Polish how it lands and want the right people to see or hear it." },
        { wing: "4w5", text: "Keep exploring private rabbit holes with zero rush to show anyone." },
        { wing: "", text: "A genuine fifty-fifty mix of sharing and keeping it private." }
      ]
    }
  ],
  5: [
    {
      id: "w5_1",
      prompt: "A new subject hooks you on a rainy Sunday. Which path pulls deeper?",
      options: [
        { wing: "5w4", text: "Offbeat creative angles, personal essays, and unexpected connections." },
        { wing: "5w6", text: "Hard data, how the system works, and testing claims against evidence." },
        { wing: "", text: "Both pull me in equally depending on the topic." }
      ]
    }
  ],
  6: [
    {
      id: "w6_1",
      prompt: "A high-stakes trip or interview is three days away. How do you steady nerves?",
      options: [
        { wing: "6w5", text: "Research every detail solo and pack a self-sufficient backup plan." },
        { wing: "6w7", text: "Talk it out with a trusted friend and crack jokes to loosen tension." },
        { wing: "", text: "Split evenly between quiet solo prep and talking with friends." }
      ]
    }
  ],
  7: [
    {
      id: "w7_1",
      prompt: "You get a Friday morning idea for a spontaneous weekend trip. What happens?",
      options: [
        { wing: "7w6", text: "Text favorite friends right away and tweak plans so your crew comes." },
        { wing: "7w8", text: "Book it decisively now and let people join if they can keep up." },
        { wing: "", text: "An even mix of rallying friends and charging ahead solo." }
      ]
    }
  ],
  8: [
    {
      id: "w8_1",
      prompt: "A group plan stalls because nobody wants the hard call. How do you step in?",
      options: [
        { wing: "8w7", text: "Move fast with bold options, energize the room, and push forward." },
        { wing: "8w9", text: "Stay calm and unhurried, set one steady boundary, and never budge." },
        { wing: "", text: "Both styles show up equally depending on the situation." }
      ]
    }
  ],
  9: [
    {
      id: "w9_1",
      prompt: "Someone keeps nagging you to rush a household task their way. What happens?",
      options: [
        { wing: "9w8", text: "A stubborn streak kicks in: you plant your feet and refuse to be bossed." },
        { wing: "9w1", text: "You follow a fair standard neatly while keeping irritation tucked inside." },
        { wing: "", text: "Both reactions feel equally familiar to me." }
      ]
    }
  ]
};

export function scoreEnneagramCore(answers = {}) {
  const scores = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
  const priorityHits = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };

  for (const q of ENNEAGRAM_CORE_SCENARIOS) {
    const pickedId = answers[q.id];
    if (!pickedId) continue;
    const opt = q.options.find(o => o.id === pickedId);
    if (!opt || !opt.add) continue;
    const prio = Number(q.tiePriority || 0);
    for (const [coreStr, pts] of Object.entries(opt.add)) {
      const k = Number(coreStr);
      if (k in scores) {
        scores[k] += pts;
        if (prio > 0) priorityHits[k] += prio;
      }
    }
  }

  const baseRanked = Object.values(ENNEAGRAM_CORES)
    .map(c => ({ ...c, score: Math.round(scores[c.num] * 100) / 100 }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (priorityHits[b.num] !== priorityHits[a.num]) return priorityHits[b.num] - priorityHits[a.num];
      return a.num - b.num;
    });

  const preTieLead = baseRanked.length >= 2
    ? Math.round((baseRanked[0].score - baseRanked[1].score) * 100) / 100
    : 0;
  const allowTiebreaker = preTieLead < ENNEAGRAM_CLEAR_LEAD_MARGIN;

  const rawTie = typeof answers[ENNEAGRAM_TIEBREAKER_ID] === "string" ? answers[ENNEAGRAM_TIEBREAKER_ID] : "";
  const tieMatch = allowTiebreaker ? rawTie.match(/^core_([1-9])$/) : null;
  let confirmedCore = null;
  if (tieMatch) {
    confirmedCore = Number(tieMatch[1]);
    const preTieMax = baseRanked[0]?.score || 0;
    scores[confirmedCore] = Math.round(Math.max(scores[confirmedCore] + 4.2, preTieMax + 2.5) * 100) / 100;
  }

  const rankedCores = Object.values(ENNEAGRAM_CORES)
    .map(c => ({ ...c, score: Math.round(scores[c.num] * 100) / 100 }))
    .sort((a, b) => {
      if (confirmedCore !== null) {
        if (a.num === confirmedCore) return -1;
        if (b.num === confirmedCore) return 1;
      }
      if (b.score !== a.score) return b.score - a.score;
      if (priorityHits[b.num] !== priorityHits[a.num]) return priorityHits[b.num] - priorityHits[a.num];
      return a.num - b.num;
    });

  return {
    topCore: rankedCores[0],
    runnerUpCore: rankedCores[1],
    rankedCores,
    scoresByType: scores,
    confirmedCore,
    tiebreakerApplied: confirmedCore !== null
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
// 3. Instinctual Drives Assessment (5 Most/Least Ranking Scenes)
// ============================================================================

export const INSTINCT_SCENARIOS = [
  {
    id: "i1",
    mode: "rank2",
    weight: 1.06,
    chapter: "Crowded Housewarming",
    prompt: "At a packed housewarming where you only know the host, what pulls you first?",
    options: [
      { id: "sp", text: "Find comfortable seating, good lighting, and the food table first." },
      { id: "so", text: "Read the room's clusters and join an easy group conversation." },
      { id: "sx", text: "Spot one captivating person or topic and lock into a deep talk." }
    ]
  },
  {
    id: "i2",
    mode: "rank2",
    weight: 1.03,
    chapter: "New City Hotel",
    prompt: "You check into a hotel in a new city with three free hours before dinner. What pulls you?",
    options: [
      { id: "sx", text: "Chase whichever street, live spot, or hidden corner feels electric." },
      { id: "sp", text: "Settle your room, grab water and snacks, and recharge your body." },
      { id: "so", text: "Ask locals or friends where neighborhood regulars actually gather." }
    ]
  },
  {
    id: "i3",
    mode: "rank2",
    weight: 1.0,
    chapter: "Ordinary Week Closeness",
    prompt: "With someone you trust deeply, which ordinary-week moment matters most?",
    options: [
      { id: "so", text: "Swapping updates on mutual friends and backing each other in groups." },
      { id: "sx", text: "Late-night candid talk where polite small talk completely drops away." },
      { id: "sp", text: "Cooking dinner quietly together and sharing a calm, reliable home rhythm." }
    ]
  },
  {
    id: "i4",
    mode: "rank2",
    weight: 1.11,
    chapter: "Hectic Month Stress",
    prompt: "During a hectic month, which slip unsettles you fastest until you fix it?",
    options: [
      { id: "sp", text: "Sleep, pantry basics, or your monthly savings buffer starting to slide." },
      { id: "sx", text: "Every week feeling lukewarm and predictable with zero spark or pull." },
      { id: "so", text: "Awkward distance in a close friend group or team leaving you unsure." }
    ]
  },
  {
    id: "i5",
    mode: "rank2",
    weight: 0.95,
    chapter: "Next Year's Offer",
    prompt: "Choosing between three solid offers for next year, which perk tips your vote?",
    options: [
      { id: "so", text: "A respected seat inside a tight-knit team building something shared." },
      { id: "sp", text: "Predictable hours, steady finances, and a quiet setup that protects health." },
      { id: "sx", text: "An intense creative challenge alongside magnetic people that excites you." }
    ]
  }
];

export function scoreInstinctAssessment(answers = {}) {
  const scores = { sp: 0, sx: 0, so: 0 };
  const mostCounts = { sp: 0, sx: 0, so: 0 };
  const leastCounts = { sp: 0, sx: 0, so: 0 };

  for (const q of INSTINCT_SCENARIOS) {
    const raw = answers[q.id];
    if (!raw) continue;
    const mult = Number(q.weight || 1);
    if (typeof raw === "object") {
      const most = typeof raw.most === "string" ? raw.most : "";
      const least = typeof raw.least === "string" ? raw.least : "";
      if (most && most in scores) {
        scores[most] += 3.0 * mult;
        mostCounts[most] += 1;
      }
      if (least && least !== most && least in scores) {
        scores[least] -= 2.0 * mult;
        leastCounts[least] += 1;
      }
    } else if (typeof raw === "string" && raw in scores) {
      scores[raw] += 3.0 * mult;
      mostCounts[raw] += 1;
    }
  }
  for (const k of Object.keys(scores)) {
    scores[k] = Math.round(scores[k] * 100) / 100;
  }

  const ordered = Object.keys(scores).sort((a, b) => {
    if (scores[b] !== scores[a]) return scores[b] - scores[a];
    if (mostCounts[b] !== mostCounts[a]) return mostCounts[b] - mostCounts[a];
    if (leastCounts[a] !== leastCounts[b]) return leastCounts[a] - leastCounts[b];
    return a.localeCompare(b);
  });
  const [dom, aux, blind] = ordered;
  const stackCode = `${dom}/${aux}`;
  const domGap = Math.round((scores[dom] - scores[aux]) * 100) / 100;
  const auxGap = Math.round((scores[aux] - scores[blind]) * 100) / 100;
  let runnerUpCode = null;
  if (domGap <= 6.5 && domGap <= auxGap) {
    runnerUpCode = `${aux}/${dom}`;
  } else if (auxGap <= 6.5 && leastCounts[blind] < 4) {
    runnerUpCode = `${dom}/${blind}`;
  }
  const hasCloseRunnerUp = Boolean(runnerUpCode && INSTINCT_STACKS[runnerUpCode]);

  return {
    topStack: INSTINCT_STACKS[stackCode] || INSTINCT_STACKS["sp/sx"],
    runnerUpStack: hasCloseRunnerUp ? INSTINCT_STACKS[runnerUpCode] : null,
    hasCloseRunnerUp,
    blindSpot: blind,
    scores,
    mostCounts,
    leastCounts
  };
}

// ============================================================================
// 4. Shared Canonical Question Count Bounds (Single Source of Truth for UI)
// ============================================================================

const _mbtiBaseCount = MBTI_SCENARIOS.filter(q => !q.tiebreakAxis).length;
const _ennCoreCount = ENNEAGRAM_CORE_SCENARIOS.length;

export const ASSESSMENT_COUNTS = {
  mbti: {
    base: _mbtiBaseCount,
    max: MBTI_SCENARIOS.length,
    shortRange: `${_mbtiBaseCount}-${MBTI_SCENARIOS.length} Qs`,
    labelRange: `${_mbtiBaseCount} to ${MBTI_SCENARIOS.length}`
  },
  enneagram: {
    core: _ennCoreCount,
    min: _ennCoreCount + 1,
    max: _ennCoreCount + 2,
    shortRange: `${_ennCoreCount + 1}-${_ennCoreCount + 2} Qs`,
    labelRange: `${_ennCoreCount + 1} to ${_ennCoreCount + 2}`
  },
  instinct: {
    total: INSTINCT_SCENARIOS.length,
    shortRange: `${INSTINCT_SCENARIOS.length} Qs`,
    labelRange: `${INSTINCT_SCENARIOS.length}`
  }
};

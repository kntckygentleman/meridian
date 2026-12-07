// Standalone Psychometric Scenario Assessments for Meridian Onboarding:
// 1. MBTI (8 real-life scenario questions scoring all 8 Jungian cognitive functions -> Top 2 types)
// 2. Enneagram Core & Wing (9 triad-intersection scenarios across Center, Harmonic, & Hornevian + 2 dynamic Wing scenarios)
// 3. Instinctual Stack (6 scenarios scoring sp, sx, so + blind spot)
// All copy passes src/voice-guard.js (mode: "pedagogy").

import { ENNEAGRAM_CORES, INSTINCT_STACKS, MBTI_TYPES } from "./typology.js";

// ============================================================================
// 1. Myers-Briggs Cognitive Function Scenario Assessment (8 Questions)
// ============================================================================

export const MBTI_SCENARIOS = [
  {
    id: "m1",
    chapter: "How You Spot Patterns & Facts",
    prompt: "You step into a messy, unfamiliar problem at work or home with zero instruction manual. What do you do in the first fifteen minutes?",
    whyHint: "Compares how your eyes naturally scan new territory before you start making decisions.",
    options: [
      {
        id: "ne",
        text: "Sketch four or five side-angles, ask open 'what if' questions, and connect it to similar puzzles from unrelated fields.",
        weights: { Ne: 3.2 }
      },
      {
        id: "ni",
        text: "Sit quietly until all the loose details settle into one underlying pattern showing where this whole thing is heading.",
        weights: { Ni: 3.2 }
      },
      {
        id: "se",
        text: "Touch the actual materials, test a quick first move right away, and watch what responds in real time.",
        weights: { Se: 3.2 }
      },
      {
        id: "si",
        text: "Check what worked the last time a situation looked like this, organize the known facts, and inspect the concrete details.",
        weights: { Si: 3.2 }
      }
    ]
  },
  {
    id: "m2",
    chapter: "How You Spot Patterns & Facts",
    prompt: "Halfway through an ongoing group project, what makes you notice first that the current plan is drifting off course?",
    whyHint: "Reveals which kind of signal catches your attention without conscious effort.",
    options: [
      {
        id: "ne",
        text: "A sudden side-idea exposes an unexpected option nobody in the room even considered exploring yet.",
        weights: { Ne: 3.2 }
      },
      {
        id: "ni",
        text: "A quiet conviction that the trajectory leads straight into a bottleneck three months from now.",
        weights: { Ni: 3.2 }
      },
      {
        id: "se",
        text: "Immediate tone, pacing, or physical friction right in front of you tells you people are stalling now.",
        weights: { Se: 3.2 }
      },
      {
        id: "si",
        text: "Specific benchmarks, promises, or quality details slipped compared to the steady baseline you remember.",
        weights: { Si: 3.2 }
      }
    ]
  },
  {
    id: "m3",
    chapter: "How You Weigh Hard Calls",
    prompt: "You have to make an important call before every fact is settled. Which inner test settles the decision for you?",
    whyHint: "Measures whether your judgment checks internal logic, measurable results, personal conscience, or shared harmony first.",
    options: [
      {
        id: "ti",
        text: "Stripping the reasoning down to first principles: does the underlying explanation actually hold together without loopholes?",
        weights: { Ti: 3.2 }
      },
      {
        id: "te",
        text: "Looking at clear cause, effect, and cost: which option produces the cleanest measurable outcome on schedule?",
        weights: { Te: 3.2 }
      },
      {
        id: "fi",
        text: "Checking quiet conscience: even if it takes longer or surprises others, can I stand behind this sincerely?",
        weights: { Fi: 3.2 }
      },
      {
        id: "fe",
        text: "Reading how the choice lands on everyone involved: does this keep mutual trust intact and bring people with us?",
        weights: { Fe: 3.2 }
      }
    ]
  },
  {
    id: "m4",
    chapter: "How You Weigh Hard Calls",
    prompt: "During a tense disagreement with smart people you respect, what annoys you fastest?",
    whyHint: "Irritation during debate often points directly at your primary decision standard.",
    options: [
      {
        id: "ti",
        text: "Repeating fuzzy buzzwords or sloppy claims that collapse as soon as someone asks how the argument actually works.",
        weights: { Ti: 3.2 }
      },
      {
        id: "te",
        text: "Going around in abstract circles for an hour without naming an owner, deadline, or clear next milestone.",
        weights: { Te: 3.2 }
      },
      {
        id: "fi",
        text: "Pretending enthusiasm for consensus just to look agreeable when someone's real conviction points the other way.",
        weights: { Fi: 3.2 }
      },
      {
        id: "fe",
        text: "Scoring sharp intellectual points while ignoring the tension rising across the room.",
        weights: { Fe: 3.2 }
      }
    ]
  },
  {
    id: "m5",
    chapter: "Your Default Morning Rhythm",
    prompt: "When nobody is rushing you on an ordinary morning, how does your attention naturally start moving?",
    whyHint: "Distinguishes which habit runs automatically in first gear versus which one supports it as a co-pilot.",
    options: [
      {
        id: "ep",
        text: "Curiosity pulls outward right away: checking what shifted, tossing around fresh leads, or diving straight into live action.",
        weights: { Ne: 1.9, Se: 1.9 }
      },
      {
        id: "ip",
        text: "Stepping back quietly to review the big arc or check trusted notes before deciding where to spend the day's focus.",
        weights: { Ni: 1.9, Si: 1.9 }
      },
      {
        id: "ej",
        text: "Setting clear priorities out loud, structuring steps, or checking in on the people counting on you.",
        weights: { Te: 1.9, Fe: 1.9 }
      },
      {
        id: "ij",
        text: "Working privately through a thorny puzzle or checking in with your own principles before opening the door to others.",
        weights: { Ti: 1.9, Fi: 1.9 }
      }
    ]
  },
  {
    id: "m6",
    chapter: "What Drains You Under Pressure",
    prompt: "At the end of an exhausting week, which mistake or blind spot catches you off guard first?",
    whyHint: "Tracks the opposite pole of your strongest habit, helping separate closely related types.",
    options: [
      {
        id: "low_si",
        text: "Letting routine errands, meals, and sleep slip while chasing five exciting threads at once.",
        weights: { Ne: 1.5, Se: 1.5, Si: -0.6 }
      },
      {
        id: "low_se",
        text: "Locking onto one careful expectation and getting jarred when unexpected real-world chaos interrupts.",
        weights: { Ni: 1.5, Si: 1.5, Se: -0.6 }
      },
      {
        id: "low_fi",
        text: "Carrying practical goals or everyone else's expectations flat-out until quiet personal resentment boils over.",
        weights: { Te: 1.5, Fe: 1.5, Fi: -0.6 }
      },
      {
        id: "low_fe",
        text: "Pulling behind a private wall, nitpicking flaws solo, and skipping small social check-ins that mattered.",
        weights: { Ti: 1.5, Fi: 1.5, Fe: -0.6 }
      }
    ]
  },
  {
    id: "m7",
    chapter: "Settling Complex Decisions",
    prompt: "When a major personal or creative decision feels almost right, what is your natural closing move?",
    whyHint: "Tests whether closure comes from narrowing toward a settled path or testing fresh openings.",
    options: [
      {
        id: "ne_open",
        text: "Keep a few parallel doors cracked until an unexpected link shows a smarter third option.",
        weights: { Ne: 1.7, Ti: 0.6, Fi: 0.6 }
      },
      {
        id: "ni_converge",
        text: "Cut away competing noise until one long-range path stands out clearly above the rest.",
        weights: { Ni: 1.7, Te: 0.6, Fe: 0.6 }
      },
      {
        id: "se_test",
        text: "Take a tangible step immediately and let real-time feedback tell you whether to double down or pivot.",
        weights: { Se: 1.7, Ti: 0.6, Fi: 0.6 }
      },
      {
        id: "si_verify",
        text: "Double-check proven precedents and practical upkeep so the decision holds up calmly next year too.",
        weights: { Si: 1.7, Te: 0.6, Fe: 0.6 }
      }
    ]
  },
  {
    id: "m8",
    chapter: "How Close Friends Describe You",
    prompt: "If someone who knows you well described how you help a friend through a tough week, what would they say?",
    whyHint: "Checks how your thinking and values show up naturally around trusted people.",
    options: [
      {
        id: "ti_helper",
        text: "Untangles the confusing knot calmly with sharp questions until the person sees the core problem clearly.",
        weights: { Ti: 1.8 }
      },
      {
        id: "te_helper",
        text: "Helps turn a vague overwhelm into a practical step-by-step plan and removes real bottlenecks.",
        weights: { Te: 1.8 }
      },
      {
        id: "fi_helper",
        text: "Listens without fake cheerleading and stands faithfully beside what genuinely matters to them.",
        weights: { Fi: 1.8 }
      },
      {
        id: "fe_helper",
        text: "Notices unspoken exhaustion immediately, warms the room, and helps people feel genuinely understood.",
        weights: { Fe: 1.8 }
      }
    ]
  }
];

export function scoreMbtiAssessment(answers = {}) {
  const fnScores = { Ni: 0, Ne: 0, Si: 0, Se: 0, Ti: 0, Te: 0, Fi: 0, Fe: 0 };
  for (const q of MBTI_SCENARIOS) {
    const pickedId = answers[q.id];
    if (!pickedId) continue;
    const opt = q.options.find(o => o.id === pickedId);
    if (!opt) continue;
    for (const [fn, w] of Object.entries(opt.weights)) {
      if (fn in fnScores) fnScores[fn] += w;
    }
  }

  const rankedTypes = Object.values(MBTI_TYPES)
    .map(t => {
      const [dom, aux, tert, inf] = t.stack;
      const score = 3.0 * fnScores[dom] + 2.2 * fnScores[aux] + 0.65 * fnScores[tert] - 0.35 * fnScores[inf];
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
    confidenceDelta: Math.round((topMatch.score - runnerUp.score) * 100) / 100
  };
}

// ============================================================================
// 2. Enneagram Core & Dynamic Wing Assessment (9 Core + 2 Wing Questions)
// ============================================================================

export const ENNEAGRAM_CORE_SCENARIOS = [
  {
    id: "e1",
    chapter: "Core Intelligence Center",
    prompt: "Before words even catch up, where does your gut reaction land first when an unexpected problem hits?",
    whyHint: "Enneagram separates instinctual Gut (8, 9, 1), relational Heart (2, 3, 4), and analytical Head (5, 6, 7) responses.",
    options: [
      { id: "gut", text: "A direct bodily sense of right vs. wrong, autonomy, or wanting things settled without fuss.", add: { 8: 2.5, 9: 2.5, 1: 2.5 } },
      { id: "heart", text: "Immediate awareness of connection, recognition, sincerity, or how you are standing with the people involved.", add: { 2: 2.5, 3: 2.5, 4: 2.5 } },
      { id: "head", text: "Rapid mental scanning: gathering answers, testing risks, or opening room to figure out what comes next.", add: { 5: 2.5, 6: 2.5, 7: 2.5 } }
    ]
  },
  {
    id: "e2",
    chapter: "Core Intelligence Center",
    prompt: "Which recurring frustration wears on you most across ordinary weeks?",
    whyHint: "Each intelligence center carries a signature tension around control, esteem, or safety.",
    options: [
      { id: "gut", text: "Feeling pushed around, ignored, or forced to live with sloppy standards when things could be straightforward.", add: { 8: 2.5, 9: 2.5, 1: 2.5 } },
      { id: "heart", text: "Feeling unappreciated, misread, or boxed into an image that leaves the real you unseen.", add: { 2: 2.5, 3: 2.5, 4: 2.5 } },
      { id: "head", text: "Feeling unprepared, cornered without clarity, or trapped in routines with zero breathing room.", add: { 5: 2.5, 6: 2.5, 7: 2.5 } }
    ]
  },
  {
    id: "e3",
    chapter: "Coping Style When Plans Break",
    prompt: "A project you care about hits an unexpected roadblock at the worst possible hour. What is your first coping move?",
    whyHint: "Maps Harmonic coping groups: objective Competency (1, 3, 5), Positive Outlook (2, 7, 9), or candid Reactive (4, 6, 8).",
    options: [
      { id: "comp", text: "Set emotions aside temporarily, isolate the facts calmly, and solve the breakdown efficiently.", add: { 1: 2.5, 3: 2.5, 5: 2.5 } },
      { id: "pos", text: "Steady the mood, reframe what is still working, and look for an upbeat way forward without dwelling.", add: { 2: 2.5, 7: 2.5, 9: 2.5 } },
      { id: "react", text: "Name the friction candidly right away and test who is actually being honest about the real stakes.", add: { 4: 2.5, 6: 2.5, 8: 2.5 } }
    ]
  },
  {
    id: "e4",
    chapter: "Coping Style When Plans Break",
    prompt: "When someone close to you offers vague reassurance instead of addressing a real snag, how do you react internally?",
    whyHint: "Shows how you handle emotional ambiguity under real pressure.",
    options: [
      { id: "comp", text: "I want objective next steps and clear standards, not hand-waving.", add: { 1: 2.5, 3: 2.5, 5: 2.5 } },
      { id: "pos", text: "If the tension is already high, I appreciate keeping spirits constructive and avoiding unnecessary drama.", add: { 2: 2.5, 7: 2.5, 9: 2.5 } },
      { id: "react", text: "Polite gloss makes me skeptical; I respect someone far more for admitting when something genuinely stings.", add: { 4: 2.5, 6: 2.5, 8: 2.5 } }
    ]
  },
  {
    id: "e5",
    chapter: "Social & Energy Stance",
    prompt: "When you walk toward something you strongly want, how do you naturally move relative to other people?",
    whyHint: "Distinguishes Assertive movers (3, 7, 8), Dutiful anchors (1, 2, 6), and Withdrawn observers (4, 5, 9).",
    options: [
      { id: "assertive", text: "Step straight forward, claim room, and push events into motion rather than waiting to be invited.", add: { 3: 2.5, 7: 2.5, 8: 2.5 } },
      { id: "dutiful", text: "Honor earned commitments first, pull your weight reliably, and look for what is fair to everyone involved.", add: { 1: 2.5, 2: 2.5, 6: 2.5 } },
      { id: "withdrawn", text: "Guard a quiet inner space first, step back from noise, and decide on your own unhurried terms.", add: { 4: 2.5, 5: 2.5, 9: 2.5 } }
    ]
  },
  {
    id: "e6",
    chapter: "Social & Energy Stance",
    prompt: "In an unstructured group where nobody has taken charge yet, where do you usually land?",
    whyHint: "Confirms your baseline relational stance under zero external structure.",
    options: [
      { id: "assertive", text: "Naturally taking initiative or energizing the room around a clear move.", add: { 3: 2.5, 7: 2.5, 8: 2.5 } },
      { id: "dutiful", text: "Spotting what needs to get handled so nothing breaks or leaves someone stranded.", add: { 1: 2.5, 2: 2.5, 6: 2.5 } },
      { id: "withdrawn", text: "Observing quietly from an angle until something genuinely earns your full focus.", add: { 4: 2.5, 5: 2.5, 9: 2.5 } }
    ]
  },
  {
    id: "e7",
    chapter: "What Protects Your Peace",
    prompt: "Inside the Gut triad (autonomy, peace, integrity), which sentence sounds unmistakably like your private rule?",
    whyHint: "Directly separates Type 8, Type 9, and Type 1.",
    options: [
      { id: "t8", text: "Nobody owns my time or pushes my circle around; if something needs confrontation, I will walk straight into it.", add: { 8: 3.1 } },
      { id: "t9", text: "Most storms pass if you keep a steady keel, hear every side fairly, and protect ordinary peace at home.", add: { 9: 3.1 } },
      { id: "t1", text: "Doing clean, principled craft matters even when nobody checks your work; sloppy shortcuts bother me deeply.", add: { 1: 3.1 } },
      { id: "none", text: "None of those is my main driver; relationships or understanding worries weigh more heavily on me.", add: { 2: 0.4, 3: 0.4, 4: 0.4, 5: 0.4, 6: 0.4, 7: 0.4 } }
    ]
  },
  {
    id: "e8",
    chapter: "Identity & Appreciation",
    prompt: "Inside the Heart triad (care, competence, authenticity), which pattern shows up most when you care deeply?",
    whyHint: "Directly separates Type 2, Type 3, and Type 4.",
    options: [
      { id: "t2", text: "Noticing right away what trusted people need and stepping in warmly before they even have to ask.", add: { 2: 3.1 } },
      { id: "t3", text: "Raising the bar, turning goals into real visible wins, and earning respect through sharp execution.", add: { 3: 3.1 } },
      { id: "t4", text: "Refusing to water down honest taste or real feeling just to blend smoothly with everyone else.", add: { 4: 3.1 } },
      { id: "none", text: "None of those hits center stage for me; independence or preparation concerns fit closer.", add: { 1: 0.4, 5: 0.4, 6: 0.4, 7: 0.4, 8: 0.4, 9: 0.4 } }
    ]
  },
  {
    id: "e9",
    chapter: "Clarity & Uncertainty",
    prompt: "Inside the Head triad (depth, readiness, freedom), which habit keeps you grounded when life feels uncertain?",
    whyHint: "Directly separates Type 5, Type 6, and Type 7.",
    options: [
      { id: "t5", text: "Studying a subject to the bottom in private so you stay self-reliant and do not owe anyone blind trust.", add: { 5: 3.1 } },
      { id: "t6", text: "Pressure-testing assumptions early, checking for weak seams, and keeping loyal allies close.", add: { 6: 3.1 } },
      { id: "t7", text: "Keeping options open, spotting fresh opportunities fast, and refusing to get locked inside dull ruts.", add: { 7: 3.1 } },
      { id: "none", text: "None of those is my core pull; boundaries, peace, or personal standards lead for me.", add: { 1: 0.4, 2: 0.4, 3: 0.4, 4: 0.4, 8: 0.4, 9: 0.4 } }
    ]
  }
];

export const ENNEAGRAM_WING_SCENARIOS = {
  1: [
    {
      id: "w1_1",
      prompt: "When you hold yourself to a high standard on something important, which accent fits closer?",
      options: [
        { wing: "1w9", text: "1w9: Measured, patient, and low-key; you clean up the work quietly rather than lecturing people." },
        { wing: "1w2", text: "1w2: Warm, engaged, and hands-on; you care just as much about helping people improve alongside the work." },
        { wing: "", text: "Balanced / neither wing stands out cleanly." }
      ]
    },
    {
      id: "w1_2",
      prompt: "When someone ignores an agreed standard, what comes out first?",
      options: [
        { wing: "1w9", text: "Dry understatement and stepping back to fix the underlying structure yourself." },
        { wing: "1w2", text: "Direct coaching or stepping in personally to straighten things out with the people involved." },
        { wing: "", text: "A fairly even mix of both." }
      ]
    }
  ],
  2: [
    {
      id: "w2_1",
      prompt: "How does your warmth show up around friends and collaborators?",
      options: [
        { wing: "2w1", text: "2w1: Quiet, principled dependability behind the scenes without needing public applause." },
        { wing: "2w3", text: "2w3: Upbeat, sociable energy that naturally brings groups together and lifts the room." },
        { wing: "", text: "Balanced / neither wing stands out cleanly." }
      ]
    },
    {
      id: "w2_2",
      prompt: "When helping someone solve a snag, what feels most natural?",
      options: [
        { wing: "2w1", text: "Making sure it is handled carefully, fairly, and right from the ground up." },
        { wing: "2w3", text: "Encouraging confidence and helping them win visibly in the real world." },
        { wing: "", text: "A fairly even mix of both." }
      ]
    }
  ],
  3: [
    {
      id: "w3_1",
      prompt: "What drives your pride in finished work most strongly?",
      options: [
        { wing: "3w2", text: "3w2: Shared wins with loyal people and bringing good momentum to a group." },
        { wing: "3w4", text: "3w4: Distinct craft, original taste, and building something that clearly bears your personal signature." },
        { wing: "", text: "Balanced / neither wing stands out cleanly." }
      ]
    },
    {
      id: "w3_2",
      prompt: "Off the clock, where does your ambition lean?",
      options: [
        { wing: "3w2", text: "Connecting people, hosting effortlessly, and staying socially tuned in." },
        { wing: "3w4", text: "Private creative taste, high aesthetic bars, and unhurried personal projects." },
        { wing: "", text: "A fairly even mix of both." }
      ]
    }
  ],
  4: [
    {
      id: "w4_1",
      prompt: "How do you channel personal taste and individuality in everyday life?",
      options: [
        { wing: "4w3", text: "4w3: Turning distinct perspective into polished, visible work or lively self-expression." },
        { wing: "4w5", text: "4w5: Quiet, independent observation, digging deep into ideas far away from crowds." },
        { wing: "", text: "Balanced / neither wing stands out cleanly." }
      ]
    },
    {
      id: "w4_2",
      prompt: "In an unfamiliar room, which reflex shows up sooner?",
      options: [
        { wing: "4w3", text: "Engaging expressively and caring how your craft lands on others." },
        { wing: "4w5", text: "Watching quietly from the edge and taking in details nobody else noticed." },
        { wing: "", text: "A fairly even mix of both." }
      ]
    }
  ],
  5: [
    {
      id: "w5_1",
      prompt: "When you immerse yourself deeply in mastering a subject, what pulls you most?",
      options: [
        { wing: "5w4", text: "5w4: Original synthesis, personal creative voice, and following unconventional questions." },
        { wing: "5w6", text: "5w6: Empirical rigor, tested systems, and building knowledge that holds up under real scrutiny." },
        { wing: "", text: "Balanced / neither wing stands out cleanly." }
      ]
    },
    {
      id: "w5_2",
      prompt: "Under uncertainty, what steadies you fastest?",
      options: [
        { wing: "5w4", text: "Stepping into solitary creative reflection until an authentic angle clicks." },
        { wing: "5w6", text: "Checking concrete facts, troubleshooting edge cases, and comparing notes with a trusted equal." },
        { wing: "", text: "A fairly even mix of both." }
      ]
    }
  ],
  6: [
    {
      id: "w6_1",
      prompt: "How do you test plans and spot risks ahead of time?",
      options: [
        { wing: "6w5", text: "6w5: Independent research, dry skepticism, and relying on thorough quiet preparation." },
        { wing: "6w7", text: "6w7: Quick banter, testing ideas out loud with trusted company, and keeping humor alive under pressure." },
        { wing: "", text: "Balanced / neither wing stands out cleanly." }
      ]
    },
    {
      id: "w6_2",
      prompt: "With close allies, how does your loyalty look day to day?",
      options: [
        { wing: "6w5", text: "Measured, private, and steady through thick and thin without flashy display." },
        { wing: "6w7", text: "Warm, playful, and quick to turn tense moments into shared laughter." },
        { wing: "", text: "A fairly even mix of both." }
      ]
    }
  ],
  7: [
    {
      id: "w7_1",
      prompt: "What flavor characterizes your curiosity and forward energy?",
      options: [
        { wing: "7w6", text: "7w6: Collaborative, warm, and loyal, bringing bright ideas straight to friends and teammates." },
        { wing: "7w8", text: "7w8: Bold, direct, and self-sufficient, backing broad curiosity with unapologetic grit." },
        { wing: "", text: "Balanced / neither wing stands out cleanly." }
      ]
    },
    {
      id: "w7_2",
      prompt: "When a plan gets blocked, which instinct kicks in first?",
      options: [
        { wing: "7w6", text: "Checking in with trusted allies to improvise a smart workaround together." },
        { wing: "7w8", text: "Pushing straight through the bottleneck yourself and raising the tempo." },
        { wing: "", text: "A fairly even mix of both." }
      ]
    }
  ],
  8: [
    {
      id: "w8_1",
      prompt: "How does your independence show up on an ordinary Tuesday?",
      options: [
        { wing: "8w7", text: "8w7: High-energy, fast-moving, and entrepreneurial, chasing fresh autonomy and bold projects." },
        { wing: "8w9", text: "8w9: Calm, unhurried, and immovable, speaking only when needed and keeping peace until a boundary is crossed." },
        { wing: "", text: "Balanced / neither wing stands out cleanly." }
      ]
    },
    {
      id: "w8_2",
      prompt: "Around people inside your circle, what tempo feels truer to you?",
      options: [
        { wing: "8w7", text: "Lively candor, sharp humor, and always building the next plan." },
        { wing: "8w9", text: "Grounded presence, dry warmth, and steady quiet dependability." },
        { wing: "", text: "A fairly even mix of both." }
      ]
    }
  ],
  9: [
    {
      id: "w9_1",
      prompt: "Beneath an easygoing surface, what holds your spine straight?",
      options: [
        { wing: "9w8", text: "9w8: A stubborn independent streak that quietly digs its heels in whenever pushed." },
        { wing: "9w1", text: "9w1: A thoughtful sense of order, fair craftsmanship, and wanting things settled cleanly." },
        { wing: "", text: "Balanced / neither wing stands out cleanly." }
      ]
    },
    {
      id: "w9_2",
      prompt: "When you finally step in to settle an issue, what is your tone?",
      options: [
        { wing: "9w8", text: "Blunt, plain-spoken realism that ends debate quickly." },
        { wing: "9w1", text: "Measured fairness that points out the principled path cleanly." },
        { wing: "", text: "A fairly even mix of both." }
      ]
    }
  ]
};

export function scoreEnneagramCore(answers = {}) {
  const scores = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
  for (const q of ENNEAGRAM_CORE_SCENARIOS) {
    const pickedId = answers[q.id];
    if (!pickedId) continue;
    const opt = q.options.find(o => o.id === pickedId);
    if (!opt || !opt.add) continue;
    for (const [coreStr, pts] of Object.entries(opt.add)) {
      const k = Number(coreStr);
      if (k in scores) scores[k] += pts;
    }
  }

  const rankedCores = Object.values(ENNEAGRAM_CORES)
    .map(c => ({ ...c, score: Math.round(scores[c.num] * 100) / 100 }))
    .sort((a, b) => b.score - a.score || a.num - b.num);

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
  if (balancedVotes >= 2 || (counts[wA] === counts[wB])) {
    return { wing: "", isBalanced: true, options: core.wings };
  }
  return {
    wing: counts[wA] > counts[wB] ? wA : wB,
    isBalanced: false,
    options: core.wings
  };
}

// ============================================================================
// 3. Instinctual Stack Scenario Assessment (6 Questions: sp / sx / so)
// ============================================================================

export const INSTINCT_SCENARIOS = [
  {
    id: "i1",
    chapter: "Everyday Priorities",
    prompt: "When life gets busy and you have to triage your time, which area refuses to wait?",
    whyHint: "Identifies which basic survival pull takes priority before you feel settled.",
    options: [
      { id: "sp", text: "Sleep, good food, physical energy, finances, and making sure your home base is in order.", weights: { sp: 2.6 } },
      { id: "sx", text: "Protecting undivided time for deep one-on-one chemistry or an absorbing pursuit that lights you up.", weights: { sx: 2.6 } },
      { id: "so", text: "Staying tuned in to your friends, team morale, and where you stand in your wider community.", weights: { so: 2.6 } }
    ]
  },
  {
    id: "i2",
    chapter: "Social Rooms & Gatherings",
    prompt: "You walk into an evening gathering with a mix of close friends and strangers. Where does your attention naturally go?",
    whyHint: "Even people of the same personality type behave differently in groups depending on their top instinct.",
    options: [
      { id: "sp", text: "Finding comfortable seating, decent food or drink, and tracking your own energy so you leave before burning out.", weights: { sp: 2.5 } },
      { id: "sx", text: "Locking into one magnetic, candid conversation in a quiet corner instead of making small talk with twelve people.", weights: { sx: 2.5 } },
      { id: "so", text: "Reading the room's temperature, noticing who knows whom, and pulling quieter guests into the shared circle.", weights: { so: 2.5 } }
    ]
  },
  {
    id: "i3",
    chapter: "Free Saturdays",
    prompt: "With zero obligations on a free Saturday afternoon, which hour restores you most genuinely?",
    whyHint: "Compares how physical grounding, intense immersion, or shared belonging recharges you.",
    options: [
      { id: "sp", text: "Training, cooking something from scratch, upgrading a practical tool, or enjoying uninterrupted quiet at home.", weights: { sp: 2.5 } },
      { id: "sx", text: "Diving completely into a creative jam, intense conversation, or passion project that makes time disappear.", weights: { sx: 2.5 } },
      { id: "so", text: "Hanging out with your regular crew, catching local culture, or trading notes on a shared team goal.", weights: { so: 2.5 } }
    ]
  },
  {
    id: "i4",
    chapter: "Early Warning Signs",
    prompt: "What is usually the first signal that your weeks have gotten out of balance?",
    whyHint: "Your dominant instinct alarms first when daily balance slips.",
    options: [
      { id: "sp", text: "Physical tension, messy routines, or feeling uneasy until finances, sleep, and home tasks feel solid.", weights: { sp: 2.5 } },
      { id: "sx", text: "Restless boredom and flattening out because life feels polite, predictable, and short on real spark.", weights: { sx: 2.5 } },
      { id: "so", text: "Feeling isolated, out of the loop, or frustrated with awkward group friction around you.", weights: { so: 2.5 } }
    ]
  },
  {
    id: "i5",
    chapter: "In Close Bonds",
    prompt: "In a close relationship or key partnership, what proves trust fastest to you?",
    whyHint: "Separates practical stewardship, intense focus, and shared social alignment.",
    options: [
      { id: "sp", text: "Showing up reliably in daily life: sharing domestic rhythm, respecting quiet hours, and keeping practical promises.", weights: { sp: 2.4 } },
      { id: "sx", text: "Total presence when together: zero masks, sharp banter, and real undivided focus on each other.", weights: { sx: 2.4 } },
      { id: "so", text: "Backing each other openly in public, sharing values, and building a life that welcomes trusted friends.", weights: { so: 2.4 } }
    ]
  },
  {
    id: "i6",
    chapter: "Your Quiet Blind Spot",
    prompt: "Be honest: which lane is easiest for you to forget about completely until someone else brings it up?",
    whyHint: "Naming your lowest priority locks in the exact order of your three-part stack.",
    options: [
      { id: "blind_sp", text: "Remembering mundane upkeep, stocking the fridge, or pacing sleep when an exciting project is moving.", weights: { sp: -2.3, sx: 1.0, so: 1.0 } },
      { id: "blind_sx", text: "Leaning into raw intensity, spontaneous chemistry, or dropping steady balance for total one-track absorption.", weights: { sx: -2.3, sp: 1.0, so: 1.0 } },
      { id: "blind_so", text: "Keeping up with group chats, networking events, and subtle social expectations across large circles.", weights: { so: -2.3, sp: 1.0, sx: 1.0 } }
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

  const tieOrder = { sp: 3, sx: 2, so: 1 };
  const ordered = Object.keys(scores).sort((a, b) => scores[b] - scores[a] || tieOrder[b] - tieOrder[a]);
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

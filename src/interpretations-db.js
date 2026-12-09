// Voice-clean, plain-English prose catalogs for Natal placements, Houses, Magi Geometry,
// Chiron & Saturn Alignments, and Personal Transits.
// Validated against src/voice-guard.js (mode: "reading") and 5-word stem diversity checks.

export const BODY_SIGN_PROSE = {
  sun: {
    Aries: "You wake up sharpest when a challenge is brand new and nobody has written the playbook yet. Waiting on consensus drains your patience faster than hard work ever could.",
    Taurus: "You trust what holds up under your own two hands and build your life at an unhurried, deliberate pace. Flashy shortcuts interest you far less than results that still stand five years later.",
    Gemini: "Curiosity drives almost everything you do, pulling your attention across books, side projects, and lively conversation. You feel most yourself when trading ideas in real time with someone quick.",
    Cancer: "Loyalty to your inner circle anchors your sense of purpose, even when you keep your softer side private at first. You notice unspoken history in a room long before anyone names it.",
    Leo: "You bring natural warmth and unmistakable personal pride to the work and people you care about. Half-hearted effort feels foreign to you once your name is on something.",
    Virgo: "Competence is a quiet point of honor for you, showing up in how carefully you spot what needs fixing. You take real satisfaction in making complicated work look effortless.",
    Libra: "Fairness and clear proportion matter deeply to your sense of self, especially when competing viewpoints collide. You think sharpest across the table from an honest equal.",
    Scorpio: "Surface answers rarely satisfy you once a subject or person catches your serious attention. You prefer complete candor with a trusted few over easy applause from a crowd.",
    Sagittarius: "Open room to explore and speak plainly keeps your spirit intact. You look for the wider principle behind everyday facts and get restless inside narrow routines.",
    Capricorn: "Earned self-respect matters more to you than quick praise, so you measure yourself by what holds up under real responsibility. Long climbs suit your temperament better than most.",
    Aquarius: "Independent judgment comes first for you, even when that means standing slightly outside the consensus of the room. You care about how a whole structure works for everyone, minus the conformity.",
    Pisces: "Perceptive imagination colors how you move through the world, letting you pick up subtle shifts in atmosphere early. Quiet unstructured time keeps your creativity clear."
  },
  moon: {
    Aries: "Emotionally, you process friction fast and prefer clearing the air right away over letting tension simmer overnight. Physical motion settles your nerves better than sitting still.",
    Taurus: "Good food, familiar surroundings, and an unhurried evening restore your footing better than long pep talks. Once your loyalty settles on someone, it stays steady through rough weather.",
    Gemini: "Talking a feeling out loud or writing notes helps you understand what is actually bothering you. Silence and boredom weigh on your mood faster than a busy afternoon.",
    Cancer: "Home base is sacred territory for your nervous system, and you remember small gestures of care for years. When life gets loud, retreating somewhere private brings your clarity back.",
    Leo: "Generous warmth comes naturally when you feel appreciated and met in good faith. Cold indifference stings more than honest disagreement, because your heart shows up wholeheartedly.",
    Virgo: "Putting tangible order back into your room, desk, or schedule calms an overloaded day right down. You often show affection by quietly handling practical details before someone asks.",
    Libra: "Harsh or chaotic rooms wear on you quickly, so you naturally smooth out jagged edges in conversation. Mutual courtesy and an uncluttered environment help you breathe easier.",
    Scorpio: "Feelings run deep and private behind a composed face until someone proves worthy of real trust. Pretending everything is fine insults your intelligence when something real is on the table.",
    Sagittarius: "Fresh air, dry humor, and a wider horizon pull you out of heavy moods reliably. Feeling micromanaged or emotionally cornered triggers an immediate urge for breathing room.",
    Capricorn: "Under emotional pressure, your first instinct is staying useful and keeping your composure intact. You relax deepest around dependable people who never make you carry the whole load alone.",
    Aquarius: "Stepping back to observe your own feelings with a little breathing room helps you make sense of them. You value friendships and partnerships that leave plenty of space for individuality.",
    Pisces: "Other people's moods wash across your radar easily unless you protect regular stretches of quiet solitude. Music, water, or unscheduled evenings clear out accumulated static."
  },
  mercury: {
    Aries: "Your mind cuts straight to the point and tests ideas by speaking candidly. Drawn-out preambles try your patience when a direct two-sentence answer is sitting right there.",
    Taurus: "You chew on new claims methodically until the practical facts line up in plain daylight. Once you reach a conclusion, fast-talking hype will never budge your judgment.",
    Gemini: "Words and cross-disciplinary connections come quickly, letting you translate dense subjects with light wit. Keeping two lines of inquiry open at once actually sharpens your focus.",
    Cancer: "Memory and human context guide how you listen, so you hear tone and subtext alongside literal words. Stories and concrete lived examples stick with you longer than dry abstractions.",
    Leo: "You speak with warmth, conviction, and a knack for framing the main idea so a room remembers it. Dry technical trivia matters less to you than the central point at stake.",
    Virgo: "Sloppy reasoning jumps off the page to your eye within seconds. Breaking a tangled problem into clean, verifiable pieces is where your thinking shines.",
    Libra: "Every strong argument makes you curious about the strongest counter-argument across the aisle. Weighing both sides fairly gives your writing and speech real diplomatic weight.",
    Scorpio: "Polite talking points bounce right off you while your attention tracks the motive underneath. Investigative research and candid one-on-one talks bring out your sharpest insights.",
    Sagittarius: "Big-picture synthesis comes naturally, linking history, philosophy, and lived pattern in plain speech. Occasionally your candor lands blunt simply because you skip diplomatic padding.",
    Capricorn: "Dry realism shapes how you plan and speak, stripping away wishful thinking early. Clear structure and dry understatement carry more authority for you than grand promises.",
    Aquarius: "Counterintuitive angles catch your attention long before conventional wisdom notices them. Debating ideas purely on their merits without taking disagreement personally energizes your mind.",
    Pisces: "Analogy, rhythm, and visual intuition carry weight alongside step-by-step deduction in how you think. Sometimes the clearest phrasing arrives five minutes after you stop forcing it."
  },
  venus: {
    Aries: "Affection looks candid, lively, and refreshingly direct when someone earns your interest. Passive hints bore you compared with playful honesty and shared nerve.",
    Taurus: "Lasting quality, tactile comfort, and unhurried loyalty define what you value in love and craft. Showing up consistently means ten times more to you than grand speeches.",
    Gemini: "Mental chemistry, dry banter, and shared curiosity open the door to your heart first. A partner who makes you laugh and trades ideas late into the night keeps warmth alive.",
    Cancer: "Care shows up as protective loyalty, remembering small favorites, and building a genuine refuge together. Emotional safety has to feel real before you drop your guard.",
    Leo: "Wholehearted loyalty, warmth, and celebrating the people you love out loud come naturally to you. Stingy affection or cynical scorekeeping cools your interest fast.",
    Virgo: "Devotion expresses itself through attentive, thoughtful acts that make someone's actual Tuesday lighter. High standards mean you choose slowly and stay remarkably steady once committed.",
    Libra: "Graceful reciprocity, good aesthetic taste, and genuine partnership sit near the center of a good life for you. One-sided dynamics lose their charm quickly.",
    Scorpio: "All-in loyalty and unvarnished honesty matter far more to you in closeness than polite surface harmony. Shallow flirtation pales next to a bond that survives hard truth.",
    Sagittarius: "Shared adventure, candor, and room for both people to grow keep affection vibrant for you. Clingy expectations drain warmth, whereas mutual trust deepens it.",
    Capricorn: "Respect and reliability form the bedrock of love in your book. You back commitments over years rather than weeks and admire partners with real backbone.",
    Aquarius: "Genuine friendship and intellectual respect anchor your closest bonds. Eccentricities delight you when someone stays completely authentic without demanding conformity.",
    Pisces: "Quiet tenderness, forgiveness, and poetic sensibility shape what moves you aesthetically and romantically. Clear personal boundaries ensure your generosity goes to people who reciprocate it."
  },
  mars: {
    Aries: "Action follows decision almost immediately for you, especially when a clear target sits in front of you. Short sprints of full intensity suit your physical rhythm well.",
    Taurus: "Slow to provoke and nearly impossible to push off course once started, your stamina outlasts flashier competitors. Steady daily effort finishes big builds cleanly.",
    Gemini: "Mental sparring, nimble problem-solving, and hands-on variety keep your energy high. Monotonous drudgery saps your drive unless you pair it with fresh skill.",
    Cancer: "Protective grit kicks in fiercely whenever family, home base, or trusted allies face unfair pressure. Indirect maneuvers often get you further than noisy head-on clashes.",
    Leo: "Creative boldness and visible courage fuel how you tackle ambitious goals. Backing something you genuinely believe in unlocks reserves of stamina.",
    Virgo: "Precision under pressure is your signature move when work gets messy. Channeling frustration into practical repairs or focused training keeps your edge clean.",
    Libra: "Unfairness wakes up your fighting spirit faster than personal ego ever does. Strategic timing and calm persuasion win arguments where brute force would stall.",
    Scorpio: "Relentless focus takes over once you lock onto a worthwhile objective. Few people match your staying power when stakes turn serious.",
    Sagittarius: "Enthusiastic bursts of motion carry you across wide territory whenever a goal feels meaningful. Physical movement outdoors burns off restlessness quickly.",
    Capricorn: "Disciplined pacing lets you ration effort across months without burning out in week one. Obstacles look like practical problems waiting for patient effort and grit.",
    Aquarius: "Testing unconventional methods and defending autonomy bring out your sharpest drive. Arbitrary authority triggers instant, cool-headed resistance.",
    Pisces: "Timing flows in tidal waves of quiet persistence and creative immersion rather than rigid clockwork. Working toward something humane or artistic sustains your effort."
  },
  jupiter: {
    Aries: "Opportunity opens up whenever you back your own initiative ahead of the crowd.",
    Taurus: "Patient stewardship of tangible resources and craft compounds quietly in your favor.",
    Gemini: "Wide reading, teaching, and bridging separate circles bring unexpected good fortune.",
    Cancer: "Investing in family roots, hospitality, and trusted community builds lasting abundance.",
    Leo: "Generous mentorship and putting creative work in the open expand your reach naturally.",
    Virgo: "Practical mastery and useful service earn deep credibility over time.",
    Libra: "Fair alliances, collaborative partnerships, and good counsel multiply what you can build solo.",
    Scorpio: "Deep research, crisis poise, and smart handling of shared stakes reward your nerve.",
    Sagittarius: "Broad study, travel, and candid philosophical honesty keep doors swinging open.",
    Capricorn: "Structural integrity and long-horizon responsibility build durable authority.",
    Aquarius: "Independent networks, technical curiosity, and forward-looking reforms widen your horizon.",
    Pisces: "Artistic imagination and quiet generosity draw goodwill when you least force it."
  },
  saturn: {
    Aries: "Self-command grows as you pair fast courage with patience to finish what you launch.",
    Taurus: "Financial independence and durable craft come from steady, unglamorous consistency.",
    Gemini: "Saying exactly what you mean without scattered tangents turns curiosity into real authority.",
    Cancer: "Healthy emotional boundaries let you care for your people without carrying unspoken weight.",
    Leo: "Backing creative pride with quiet daily practice frees you from needing outside applause.",
    Virgo: "Knowing when good work is finished keeps high standards from turning into perfectionism.",
    Libra: "Keeping clear agreements in close relationships builds unshakeable mutual respect.",
    Scorpio: "Honest self-reliance around power and trust forges rare emotional resilience.",
    Sagittarius: "Testing big convictions against lived proof turns broad ideas into earned wisdom.",
    Capricorn: "Pacing ambition sustainably ensures your competence serves your life rather than owning it.",
    Aquarius: "Turning independent ideals into concrete group commitments earns lasting respect.",
    Pisces: "Putting simple daily structure underneath creative sensitivity grounds your best work."
  },
  uranus: {
    Aries: "Sudden flashes of independent nerve push you to pioneer fresh ground early.",
    Taurus: "Practical habits and money views stay pragmatic while discarding outdated conventions.",
    Gemini: "Fast lateral leaps across disciplines keep your thinking decades ahead of stale orthodoxy.",
    Cancer: "Home base and chosen family follow an original rhythm built on real freedom.",
    Leo: "Self-expression refuses templates, insisting on unmistakable originality.",
    Virgo: "Tools, workflows, and craft methods get reinvented whenever standard habits waste time.",
    Libra: "Partnerships thrive on equality, candid air, and room for two autonomous adults.",
    Scorpio: "Psychological honesty cuts straight past taboo whenever stagnant patterns need clearing.",
    Sagittarius: "Travel, inquiry, and worldview stay wide open to fresh empirical discovery.",
    Capricorn: "Institutions earn your respect only when their structure still solves real problems.",
    Aquarius: "Independent systems thinking and technical curiosity feel completely natural.",
    Pisces: "Intuitive breakthroughs arrive sideways during quiet hours off the clock."
  },
  neptune: {
    Aries: "Idealistic conviction sparks whenever a fresh cause asks for imaginative courage.",
    Taurus: "Sensory beauty, music, and natural landscapes ground your creative imagination.",
    Gemini: "Lyrical phrasing and subtle metaphor slip naturally into everyday speech.",
    Cancer: "Deep empathy for home and memory softens sharp edges around trusted people.",
    Leo: "Dramatic storytelling and generous romance color your creative vision.",
    Virgo: "Quiet devotion shows up in humble craft and practical care.",
    Libra: "Poetic ideals around harmony benefit from candid, grounded conversation.",
    Scorpio: "Magnetic intuition picks up emotional undercurrents beneath ordinary life.",
    Sagittarius: "Philosophical wonder reaches toward wider meaning across cultures.",
    Capricorn: "Pragmatic realism pairs with a quiet dream of work worth remembering.",
    Aquarius: "Humane ideals look toward fairer possibilities for future generations.",
    Pisces: "Artistic receptivity and deep compassion run effortlessly when boundaries stay clear."
  },
  pluto: {
    Aries: "Fierce autonomy insists on clearing away half-hearted false starts.",
    Taurus: "Material resilience rebuilds stronger whenever old attachments outlive their purpose.",
    Gemini: "Penetrating questions strip complex narratives down to unvarnished facts.",
    Cancer: "Ancestral patterns transform through honest protection of your own household.",
    Leo: "Creative intensity demands authentic stakes rather than safe imitation.",
    Virgo: "Diagnostic precision spots root causes buried underneath surface symptoms.",
    Libra: "Close partnerships ask for fearless candor and balanced power.",
    Scorpio: "Zero tolerance for pretence turns hard seasons into quiet inner authority.",
    Sagittarius: "Dogma gives way to lived truth tested in the open world.",
    Capricorn: "Outworn structures get stripped back to essentials that actually hold weight.",
    Aquarius: "Collective assumptions face cool, uncompromising structural scrutiny.",
    Pisces: "Quiet inner renewal dissolves old bitterness behind closed doors."
  },
  chiron: {
    Aries: "Early friction around asserting your own wants matures into steady courage that encourages others to stand tall.",
    Taurus: "Learning to trust your own material footing turns into calm, practical counsel when people around you feel unsteady.",
    Gemini: "Feeling misunderstood early on sharpens an uncommon gift for translating complex feelings into clear words.",
    Cancer: "Knowing what it costs to feel outside the circle makes the home base you build as an adult remarkably welcoming.",
    Leo: "Stepping past self-consciousness around visibility lets you champion other people's creative nerve without envy.",
    Virgo: "Dropping harsh self-criticism turns sharp attention to detail into calm, restorative competence.",
    Libra: "Learning that real peace includes honest disagreement makes you a fair, grounded partner.",
    Scorpio: "Walking through private loss with eyes open gives you rare composure when friends face hard truths.",
    Sagittarius: "Questioning inherited answers early helps you build a lived philosophy without preaching.",
    Capricorn: "Separating human worth from output lets you mentor others with real patience and backbone.",
    Aquarius: "Standing slightly apart from the crowd becomes quiet confidence in your own eccentricities.",
    Pisces: "Protecting gentle boundaries around your empathy turns sensitivity into steady artistic grace."
  },
  earth: {
    Aries: "Viewed from the Sun's center, your physical footing sits in Aries: real progress clicks whenever you back direct action with your own hands.",
    Taurus: "Viewed from the Sun's center, your physical footing sits in Taurus: steady craft, tangible resources, and unhurried patience anchor your best work.",
    Gemini: "Viewed from the Sun's center, your physical footing sits in Gemini: live dialogue, writing, and nimble curiosity ground your abstract aims.",
    Cancer: "Viewed from the Sun's center, your physical footing sits in Cancer: protecting home base and trusted ties gives every wider ambition real roots.",
    Leo: "Viewed from the Sun's center, your physical footing sits in Leo: wholehearted creative pride and warmth bring your quiet insights to life.",
    Virgo: "Viewed from the Sun's center, your physical footing sits in Virgo: daily craft, clean tools, and practical usefulness make big ideas real.",
    Libra: "Viewed from the Sun's center, your physical footing sits in Libra: fair partnership and balanced give-and-take steady your solo drive.",
    Scorpio: "Viewed from the Sun's center, your physical footing sits in Scorpio: candid commitment and emotional honesty anchor surface versatility.",
    Sagittarius: "Viewed from the Sun's center, your physical footing sits in Sagittarius: open exploration and plain-spoken conviction keep daily details in perspective.",
    Capricorn: "Viewed from the Sun's center, your physical footing sits in Capricorn: patient structure and earned competence carry sensitive instincts across the finish line.",
    Aquarius: "Viewed from the Sun's center, your physical footing sits in Aquarius: objective perspective and independent friendships balance personal intensity.",
    Pisces: "Viewed from the Sun's center, your physical footing sits in Pisces: unstructured quiet and creative receptivity keep sharp precision humane."
  },
  asc: {
    Aries: "People read brisk candor and readiness to move the moment you walk through the door.",
    Taurus: "First impressions register calm poise, unhurried steadiness, and grounded presence.",
    Gemini: "Observers pick up quick curiosity, observant eyes, and easy conversational agility right away.",
    Cancer: "You come across attentive and approachable while quietly sizing up whether a room feels trustworthy.",
    Leo: "Warmth, upright carriage, and unmistakable presence precede you into unfamiliar rooms.",
    Virgo: "People notice composed attention, understatement, and sharp competence first.",
    Libra: "Civil poise, fair-minded charm, and an eye for proportion shape how strangers meet you.",
    Scorpio: "Still, observant intensity signals immediately that small talk is optional around you.",
    Sagittarius: "Open humor, directness, and an unguarded stride set rooms at ease fast.",
    Capricorn: "Dry self-possession and quiet capability earn adult respect before you say ten words.",
    Aquarius: "Friendly independence and an original angle stand out without trying for attention.",
    Pisces: "Gentle receptivity and fluid adaptability let you read unfamiliar rooms effortlessly."
  },
  mc: {
    Aries: "In public work, you earn your name through independent initiative and willingness to go first.",
    Taurus: "Reputation builds steadily around tangible craft, reliability, and work that holds its value.",
    Gemini: "Vocation thrives where writing, teaching, or translating complex ideas stays central.",
    Cancer: "Long-term work feels meaningful when sheltering, stewarding, or backing people who count on you.",
    Leo: "Career momentum grows when you sign your name to original creative direction.",
    Virgo: "Professional respect gathers around technical accuracy, clean systems, and quiet mastery.",
    Libra: "Public life calls on fair judgment, negotiation, and clear aesthetic standards.",
    Scorpio: "Deep investigative work, turnarounds, or high-trust advisory roles fit your public stature.",
    Sagittarius: "Broad strategy, publishing, or cross-border exploration suit your long-range vocation.",
    Capricorn: "Executive stewardship and durable architecture define the work people trust you with.",
    Aquarius: "Independent engineering, reform, or unconventional craft sets your career apart.",
    Pisces: "Artistic direction, music, or humane counsel weave imagination into public life."
  }
};

export const HOUSE_LIFE_PROSE = {
  1: "Because this placement sits right in your first house of personal presence, people feel it immediately on meeting you.",
  2: "Positioned in your second house of money and tangible craft, this shapes how you earn independence and judge real value.",
  3: "Active in your third house of everyday speech and study, this colors daily conversations, writing, and local rhythms.",
  4: "Rooted in your fourth house of home base and private life, this shows up clearest behind closed doors with family.",
  5: "Placed in your fifth house of creative work, play, and romance, this fuels what you make and enjoy off the clock.",
  6: "Working inside your sixth house of weekday craft and physical habits, this governs how an ordinary Tuesday actually runs.",
  7: "Across the wheel in your seventh house of close partnership, this shapes how you meet a spouse or direct equal.",
  8: "Anchored in your eighth house of shared stakes and deep trust, this comes forward whenever joint finances or candor get real.",
  9: "Out in your ninth house of wide study and travel, this steers your long-range worldview and appetite for open horizons.",
  10: "High in your tenth house of vocation and public reputation, this leaves a visible mark on the career work you build.",
  11: "Set in your eleventh house of friendships and future plans, this guides the crews you join and shared goals ahead.",
  12: "Tucked into your twelfth house of private solitude and recovery, this operates quietest when the door is shut."
};

export const ASPECT_VOICE_BY_TYPE = {
  Conjunction: (otherName, otherSign) => `Standing right alongside ${otherName} in ${otherSign}, these two instincts fire together whenever either one gets called on.`,
  Opposition: (otherName, otherSign) => `Pulled across the wheel by ${otherName} in ${otherSign}, this asks you to give two competing priorities fair room instead of swinging between extremes.`,
  Trine: (otherName, otherSign) => `Backed smoothly by ${otherName} in ${otherSign}, natural cooperation here lets you recover momentum without forcing it.`,
  Square: (otherName, otherSign) => `Pressed constructively by ${otherName} in ${otherSign}, friction between these two drives is often where your sharpest competence gets forged.`,
  Sextile: (otherName, otherSign) => `Linked practically with ${otherName} in ${otherSign}, small deliberate choices unlock steady cooperation between both sides.`,
  Quincunx: (otherName, otherSign) => `Connected at an angled bridge to ${otherName} in ${otherSign}, coordinating both sides takes conscious timing adjustments that pay off with practice.`
};

export const POLYGON_PROSE_BY_KIND = {
  "Grand Trine": "Three placements form an equal triangle here, giving you a reliable reserve of natural ease whenever pressure rises elsewhere.",
  "T-Square": "An opposition funnels straight into one focal planet here, turning competing instincts into decisive, visible action.",
  "Apex Finger (Yod)": "Two supportive placements angle across the sky toward one pointed focal planet, calling for patient adjustments and specialized craft.",
  "Sextile Wedge": "One mediating placement bridges a full-circle polarity here, offering a practical middle step whenever two priorities pull apart.",
  "Symmetrical Midpoint Triangle": "One central planet sits balanced at equal angles between two companions, tying all three themes into a single steady rhythm.",
  "Grand Cross": "Four corners pull evenly from all sides of the wheel, rewarding clear priorities and calm pacing when everything asks for attention at once.",
  "Mystic Rectangle": "Two full-circle polarities interlock through supportive side angles, pairing high tension with steady practical footing.",
  "Kite": "An equal triangle points directly across the sky toward one guiding planet, giving natural talent a clear target to aim at.",
  "Symmetrical Quad": "Four distinct placements mirror each other cleanly across a shared central axis, linking separate strengths into coordinated teamwork.",
  "Wedge": "One mediating placement bridges a full-circle polarity here, offering a practical middle step whenever two priorities pull apart.",
  "Stellium": "Several planets share a single sign here, concentrating your curiosity, energy, and long-term craft in one unmistakable lane."
};

export const CHIRON_PARTNER_PROSE = {
  venus: "Warmth, mutual recognition, and genuine affection land with uncommon ease here, turning shared history into lasting fondness.",
  jupiter: "Earned perspective pairs with generous goodwill here, helping hard-won lessons open wider doors and mutual trust.",
  sun: "Personal purpose and hard-earned wisdom back each other up directly, giving your presence quiet sincerity.",
  earth: "Seen from the Sun's vantage, grounded daily action aligns directly with long-term personal trust and steadiness.",
  moon: "Emotional honesty and instinctive care reinforce one another here, making home base feel genuinely safe.",
  neptune: "Creative sensibility and long-term patience blend smoothly here, supporting music, imagination, and quiet grace."
};

export const SATURN_PARTNER_PROSE = {
  sun: "High personal standards meet real-world limits here: pacing your effort and skipping harsh self-judgment keeps your stamina intact.",
  earth: "Practical obligations ask for patient structure here, rewarding clear boundaries over carrying silent extra weight.",
  moon: "Emotional fatigue shows up quickly if unspoken duties pile up: naming when you need a quiet evening off keeps resentment out of the room.",
  mercury: "Careful skepticism sharpens your judgment here, provided you voice unfinished thoughts before perfectionism stalls the conversation.",
  venus: "Affection takes commitments seriously here: stating expectations plainly early on prevents cool distance when life gets busy.",
  mars: "Drive meets deliberate brakes here, turning raw impatience into controlled, durable craftsmanship over time.",
  jupiter: "Optimism gets tested against real budgets and schedules here, producing plans that actually survive contact with reality.",
  chiron: "Tender history meets strict accountability here: treating setbacks as practical lessons rather than permanent verdicts keeps confidence steady."
};

export const TRANSIT_OUTER_PROSE = {
  pluto: {
    Conjunction: "Deep structural honesty moves to the front burner around",
    Opposition: "Outside realities hold up an unblinking mirror to",
    Square: "Outgrown compromises ask for a clean, courageous rebuild around",
    Trine: "Quiet endurance and long-range renewal steady your hand around",
    Sextile: "Focused pruning clears away dead weight and strengthens",
    Quincunx: "Subtle power or timing shifts ask you to recalibrate",
    Parallel: "Shared sky latitude intensifies long-range focus around",
    "Contra-Parallel": "Counterbalanced sky latitude asks for candid equilibrium around"
  },
  neptune: {
    Conjunction: "Imagination softens rigid habits while asking for clear facts around",
    Opposition: "Wishful assumptions benefit from calm daylight checks around",
    Square: "Foggy schedules clear up once you simplify commitments around",
    Trine: "Creative intuition and unforced perspective flow easily into",
    Sextile: "Quiet artistic receptivity opens fresh angles around",
    Quincunx: "Pacing slows down slightly so subtler signals register around",
    Parallel: "Matching vertical sky track heightens creative sensitivity around",
    "Contra-Parallel": "Opposite vertical sky track asks for grounded boundaries around"
  },
  uranus: {
    Conjunction: "Fresh air and overdue independence shake loose stale routines around",
    Opposition: "Unexpected curveballs from outside invite nimble adjustments around",
    Square: "Restless impatience signals where old boxes have grown too small around",
    Trine: "Original experiments and smart shortcuts click smoothly around",
    Sextile: "Timely openings reward curiosity and flexible plans around",
    Quincunx: "Sudden schedule shifts call for agile course corrections around",
    Parallel: "Aligned sky latitude sparks inventive independence around",
    "Contra-Parallel": "Mirrored sky latitude prompts candid autonomy checks around"
  },
  saturn: {
    Conjunction: "Serious responsibility and durable craft take center stage around",
    Opposition: "Commitments face an honest audit of what still earns its keep around",
    Square: "Real-world friction tests foundations so weak joints get fixed around",
    Trine: "Steady discipline pays off in calm, visible competence around",
    Sextile: "Practical habits lock into place with quiet reliability around",
    Quincunx: "Workload and rest require deliberate rebalancing around",
    Parallel: "Matching sky latitude anchors patient accountability around",
    "Contra-Parallel": "Opposite sky latitude highlights clear limits and pacing around"
  },
  chiron: {
    Conjunction: "Hard-won personal wisdom steps forward with candid clarity around",
    Opposition: "Old sensitivities meet fresh perspective through honest dialogue around",
    Square: "Tender spots ask for straightforward care rather than stoic silence around",
    Trine: "Earned steadiness and warm mutual understanding flow around",
    Sextile: "Practical insight turns past friction into useful skill around",
    Quincunx: "Quiet adjustments align everyday habits with what genuinely matters around",
    Parallel: "Shared sky latitude deepens candid trust and recognition around",
    "Contra-Parallel": "Balanced sky latitude pairs honesty with practical empathy around"
  },
  jupiter: {
    Conjunction: "Confidence and fresh room to grow open a new cycle around",
    Opposition: "Generous opportunities benefit from keeping promises realistic around",
    Square: "Big enthusiasm works best when you pick two priorities instead of six around",
    Trine: "Momentum and timely goodwill back your efforts smoothly around",
    Sextile: "Helpful conversations and practical openings line up around",
    Quincunx: "Scope adjustments help new growth fit your actual week around",
    Parallel: "Matching sky latitude widens confidence and reach around",
    "Contra-Parallel": "Opposite sky latitude balances bold appetite with proportion around"
  }
};

export const TRANSIT_INNER_PROSE = {
  mars: "Short-term physical energy and direct initiative pick up speed around",
  sun: "Daylight spotlight and immediate seasonal focus highlight",
  venus: "Social ease, aesthetic pleasure, and relational warmth gather around",
  mercury: "Brisk correspondence, scheduling, and focused problem-solving center on"
};

export const PLAIN_TARGET_AREAS = {
  sun: "core direction and energy",
  moon: "home rhythm and mood",
  asc: "daily presence",
  mc: "work and reputation",
  mercury: "conversations and decisions",
  venus: "close bonds and personal taste",
  mars: "drive and pacing",
  jupiter: "growth and open plans",
  saturn: "commitments and boundaries",
  chiron: "old sensitivities and trust",
  earth: "practical footing"
};

export const PLAIN_OUTER_THEMES = {
  pluto: {
    focus: "Deep Reset Around",
    stretch: "Clearing Outgrown Habits Around",
    support: "Quiet Endurance Around"
  },
  neptune: {
    focus: "Softening Hard Edges Around",
    stretch: "Clearing Fog Around",
    support: "Fresh Creative Flow Around"
  },
  uranus: {
    focus: "Fresh Turning Point Around",
    stretch: "Shaking Up Old Rules Around",
    support: "Timely Openings Around"
  },
  saturn: {
    focus: "Serious Commitment Around",
    stretch: "Testing Limits Around",
    support: "Steady Craft Around"
  },
  chiron: {
    focus: "Candid Perspective Around",
    stretch: "Honest Care Around",
    support: "Warm Trust Around"
  },
  jupiter: {
    focus: "Fresh Room Around",
    stretch: "Pacing Big Plans Around",
    support: "Smooth Momentum Around"
  }
};

export const PLAIN_INNER_THEMES = {
  sun: "Daylight Spotlight on",
  mercury: "Brisk Conversations Around",
  venus: "Warmth and Taste Around",
  mars: "Quick Energy Around"
};

export const PLAIN_MOON_TONE = {
  Fire_new: {
    dailyHeadline: "Clean Slate for Bold Starts",
    goodFor: "Sketching a fresh goal or kicking off a solo sprint",
    watchFor: "Jumping ahead before key details catch up"
  },
  Fire_waxing: {
    dailyHeadline: "High Energy to Build Momentum",
    goodFor: "Direct conversations and taking the first real step",
    watchFor: "Pushing pace faster than your week can sustain"
  },
  Fire_full: {
    dailyHeadline: "Candid Energy Out in the Open",
    goodFor: "Clearing the air honestly and celebrating visible wins",
    watchFor: "Blunt reactions when patience runs thin"
  },
  Fire_waning: {
    dailyHeadline: "Simmering Down After Busy Days",
    goodFor: "Wrapping up open sprints and getting physical movement",
    watchFor: "Restlessness during quiet recovery hours"
  },
  Earth_new: {
    dailyHeadline: "Quiet Ground for Practical Plans",
    goodFor: "Setting simple routines, budgets, and concrete next steps",
    watchFor: "Overthinking small flaws before starting"
  },
  Earth_waxing: {
    dailyHeadline: "Steady Footing for Real Craft",
    goodFor: "Finishing tangible work and tending physical health",
    watchFor: "Getting stuck in rigid checklists"
  },
  Earth_full: {
    dailyHeadline: "Clear Proof of What Holds Up",
    goodFor: "Reviewing results and enjoying grounded comfort at home",
    watchFor: "Stubbornly holding onto stale routines"
  },
  Earth_waning: {
    dailyHeadline: "Steady Ground for Practical Cleanup",
    goodFor: "Clearing clutter, paying bills, and protecting early sleep",
    watchFor: "Carrying silent fatigue without taking a break"
  },
  Air_new: {
    dailyHeadline: "Fresh Air for New Ideas",
    goodFor: "Jotting down angles, trading notes, and comparing options",
    watchFor: "Opening five tabs and finishing none"
  },
  Air_waxing: {
    dailyHeadline: "Lively Day for Honest Dialogue",
    goodFor: "Writing, brainstorming, and sorting out scheduling details",
    watchFor: "Talking circles around a simple yes or no"
  },
  Air_full: {
    dailyHeadline: "Sharp Clarity Across Conversations",
    goodFor: "Naming expectations aloud and seeing both sides fairly",
    watchFor: "Overanalyzing tone after a call ends"
  },
  Air_waning: {
    dailyHeadline: "Sorting Signal From Static",
    goodFor: "Editing drafts, answering overdue messages, and quiet reading",
    watchFor: "Mental restlessness late in the evening"
  },
  Water_new: {
    dailyHeadline: "Quiet Reset Behind Closed Doors",
    goodFor: "Private reflection, unhurried rest, and listening to gut feel",
    watchFor: "Absorbing other people's stress as your own"
  },
  Water_waxing: {
    dailyHeadline: "Attentive Mood for Close Ties",
    goodFor: "Checking in on trusted friends and creative immersion",
    watchFor: "Reading unspoken silence too personally"
  },
  Water_full: {
    dailyHeadline: "Full Heart and Candid Instincts",
    goodFor: "Heartfelt talks with safe people and honest artistic focus",
    watchFor: "Mood swings when schedules run too loud"
  },
  Water_waning: {
    dailyHeadline: "Gentle Wind-Down and Recovery",
    goodFor: "Quiet time off the clock, music, and resetting boundaries",
    watchFor: "Pulling away without telling allies you need rest"
  }
};

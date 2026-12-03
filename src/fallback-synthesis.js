// Axis-intersection compositional synthesis engine.
// Provides immediate (<15ms) single-voice readings on initial render and offline mode,
// and gets smoothly upgraded in place when cached or live Gemini 4 Hydrogen synthesis resolves.

import { SIGNS } from "./ephemeris.js";
import { ordinalHouse } from "./houses.js";
import { ASPECT_META } from "./patterns.js";
import { ENNEAGRAM_CORES, FUNCTION_META, INSTINCT_STACKS, MBTI_TYPES, WING_HINTS } from "./typology.js";

const ELEMENT_TONE = {
  Fire: { noun: "direct momentum", verb: "initiates boldly", style: "visible conviction and candid action" },
  Earth: { noun: "tangible craft", verb: "builds patiently", style: "concrete proof, physical steadiness, and durable output" },
  Air: { noun: "conceptual clarity", verb: "connects patterns", style: "verbal precision, curiosity, and mental agility" },
  Water: { noun: "perceptive depth", verb: "reads undercurrents", style: "emotional memory, private loyalty, and protective care" }
};

const MODALITY_TONE = {
  Cardinal: "prefers setting the direction early",
  Fixed: "holds steady once committed and resists external pressure",
  Mutable: "adapts fluidly across shifting contexts and parallel interests"
};

export function applyBaselineSynthesis(profile, otherProfile = null, synastryBundle = null) {
  const mbtiObj = profile.mbti ? MBTI_TYPES[profile.mbti] : null;
  const ennObj = profile.ennCore ? ENNEAGRAM_CORES[profile.ennCore] : null;
  const wingLabel = profile.ennWing && WING_HINTS[profile.ennWing] ? profile.ennWing : (ennObj ? `Type ${ennObj.num}` : null);
  const instObj = profile.instinct ? INSTINCT_STACKS[profile.instinct] : null;
  const partnerToken = profile.id === "b" ? "{{PERSON_A}}" : "{{PERSON_B}}";

  // 1. Hydrate all planet + angle items
  for (const item of Object.values(profile.items)) {
    const signObj = SIGNS[item.signIndex];
    const houseObj = profile.houses.find(h => h.num === item.house) || profile.houses[0];
    const elTone = ELEMENT_TONE[signObj.el];
    const modTone = MODALITY_TONE[signObj.mod];
    const tightAsp = profile.aspects.find(a => a.a === item.id || a.b === item.id);
    const partnerAspNode = tightAsp ? profile.items[tightAsp.a === item.id ? tightAsp.b : tightAsp.a] : null;
    const signRulerName = profile.items[signObj.ruler]?.name || signObj.ruler;

    item.summary = `${signObj.name} ${elTone.noun} channeled into ${houseObj.shortLabel.toLowerCase()} (${houseObj.name}).`;

    const p1 = item.kind === "angle" && profile.timeUnknown
      ? `Because exact birth time is omitted, this chart uses Solar Whole-Sign houses anchored at 0\u00B0 ${profile.items.sun.signName}. Add a birth time and city anytime in Birth & Type to unlock your exact Rising sign and Midheaven degree.`
      : `${item.name} in ${item.signLabel} places ${item.shortRole.toLowerCase()} inside the ${houseObj.name} (${houseObj.arena.toLowerCase()}). ${signObj.name} is ${signObj.mod.toLowerCase()} ${signObj.el.toLowerCase()}, meaning this part of your chart ${elTone.verb}, ${modTone}, and relies on ${elTone.style}.`;

    const p2 = tightAsp && partnerAspNode
      ? `Its closest internal wire is a ${tightAsp.type.toLowerCase()} (${tightAsp.orbText} orb) with ${partnerAspNode.name} in ${partnerAspNode.signName} (${partnerAspNode.house}H), linking ${houseObj.shortLabel.toLowerCase()} directly to ${partnerAspNode.shortRole.toLowerCase()}.${item.rx ? " Retrograde motion turns this placement inward first, favoring independent verification before outward expression." : ""}`
      : `Operating cleanly inside the ${houseObj.name}, its ruler traces back through ${signRulerName} mechanics so daily choices stay coherent.${item.rx ? " Retrograde motion keeps this energy self-directed and immune to crowd pressure." : ""}`;

    item.astro = [p1, p2];

    if (mbtiObj) {
      const [dom, aux, , inf] = mbtiObj.stack;
      const domMeta = FUNCTION_META[dom];
      const auxMeta = FUNCTION_META[aux];
      const matchedFn = domMeta.planetLinks.includes(item.id)
        ? domMeta
        : auxMeta.planetLinks.includes(item.id)
          ? auxMeta
          : FUNCTION_META[inf];
      item.mbti = [
        `Inside an ${mbtiObj.code} (${mbtiObj.stack.join("-")}) mind, ${item.signName} ${item.name} colors ${matchedFn.code} (${matchedFn.shortTag}). ${matchedFn.summary}`,
        `Anchored in the ${houseObj.name}, ${signObj.el.toLowerCase()} ${elTone.noun} keeps ${dom}/${aux} processing grounded in ${houseObj.shortLabel.toLowerCase()} decisions.`
      ];
    } else {
      item.mbti = [
        `Select a Myers-Briggs type in Birth & Type to map how your cognitive stack interacts with ${item.signName} ${item.name} in the ${houseObj.name}.`
      ];
    }

    if (ennObj) {
      const wingNote = profile.ennWing && WING_HINTS[profile.ennWing]
        ? `${profile.ennWing} (${WING_HINTS[profile.ennWing].toLowerCase()})`
        : ennObj.name;
      const instNote = instObj ? ` Under your ${instObj.code} stack, energy prioritizes ${instObj.sub.split("·")[0].trim().toLowerCase()}.` : "";
      item.enneagram = [
        `Through ${wingNote}, core ${ennObj.center.toLowerCase()}-center motivation (${ennObj.coreDrive.toLowerCase()}) expresses itself through ${signObj.name}'s ${elTone.style}.`,
        `Placed in the ${houseObj.name}, you protect autonomy and momentum best when ${houseObj.shortLabel.toLowerCase()} stays aligned with your own standards.${instNote}`
      ];
    } else {
      item.enneagram = [
        `Select an Enneagram type in Birth & Type to see how your core motivation shapes ${item.signName} ${item.name}.`
      ];
    }

    if (otherProfile) {
      item.partnerMirror = buildPartnerMirrorLine(item, otherProfile, partnerToken);
    } else {
      item.partnerMirror = "";
    }
  }

  // 2. Hydrate all 12 houses
  for (const h of profile.houses) {
    const rulerItem = profile.items[h.ruler] || profile.items.sun;
    const signObj = SIGNS[h.cuspSignIndex];
    const occNames = h.occupants.map(oid => `${profile.items[oid].name} (${profile.items[oid].signName})`);
    h.summary = occNames.length
      ? `Active arena holding ${occNames.join(", ")}, steered by ${signObj.name} on the cusp.`
      : `Open ${signObj.name} arena routed cleanly through ${rulerItem.name} in the ${rulerItem.house}H.`;

    h.astro = [
      occNames.length
        ? `With ${signObj.name} on the ${h.name} cusp and ${occNames.join(" plus ")} inside, ${h.arena.toLowerCase()} is a high-focus zone in your chart. ${signObj.signHint}`
        : `An unoccupied ${h.name} in ${signObj.name} means ${h.arena.toLowerCase()} runs without constant background friction, taking its cues from ${rulerItem.name} in ${rulerItem.signName} (${rulerItem.house}H).`,
      `Because ${rulerItem.name} governs this house from your ${ordinalHouse(rulerItem.house)}, progress in ${h.shortLabel.toLowerCase()} ties directly into ${rulerItem.shortRole.toLowerCase()}.`
    ];

    h.mbti = mbtiObj
      ? [`For an ${mbtiObj.code}, ${signObj.name} on the ${h.name} channels ${mbtiObj.stack[0]}-${mbtiObj.stack[1]} judgment into ${h.shortLabel.toLowerCase()}, keeping standards practical through ${rulerItem.signName} ${rulerItem.name}.`]
      : [`Add a Myers-Briggs type in Birth & Type to map cognitive preferences across your ${h.name}.`];

    h.enneagram = ennObj
      ? [`In ${wingLabel} dynamics, the ${h.name} reflects how your ${ennObj.center.toLowerCase()} center manages ${h.shortLabel.toLowerCase()} without losing personal equilibrium.`]
      : [`Add an Enneagram type in Birth & Type to connect core drive with your ${h.name}.`];

    h.partnerMirror = otherProfile
      ? `Compare with ${partnerToken}'s ${h.name} (${otherProfile.houses[h.num - 1].cuspSign}, ruled by ${otherProfile.items[otherProfile.houses[h.num - 1].ruler].name}) to see how your ${h.shortLabel.toLowerCase()} rhythms interlock.`
      : "";
  }

  // 3. Hydrate signature patterns
  for (const pat of profile.patterns) {
    const nodeItems = pat.nodes.map(nid => profile.items[nid]).filter(Boolean);
    const names = nodeItems.map(n => `${n.name} (${n.signName}, ${n.house}H)`).join(", ");
    pat.summary = `${pat.patternKind} linking ${nodeItems.map(n => n.name).join(", ")} across your chart.`;
    pat.astro = [
      `This ${pat.patternKind} connects ${names}. Whenever one corner of this geometry activates, the linked placements respond together as a single circuit.`,
      `${pat.roleHint} In day-to-day life, leaning on ${nodeItems[nodeItems.length - 1].name} in the ${ordinalHouse(nodeItems[nodeItems.length - 1].house)} turns raw pressure into steady output.`
    ];
    pat.mbti = mbtiObj
      ? [`Within your ${mbtiObj.code} stack (${mbtiObj.stack.join("-")}), this pattern bridges ${FUNCTION_META[mbtiObj.stack[0]].shortTag.toLowerCase()} with ${FUNCTION_META[mbtiObj.stack[1]].shortTag.toLowerCase()}, preventing scattered effort.`]
      : [`Add your Myers-Briggs type in Birth & Type to see how this ${pat.patternKind} supports your cognitive stack.`];
    pat.enneagram = ennObj
      ? [`For ${wingLabel}, this circuit supplies reliable traction for ${ennObj.coreDrive.toLowerCase().replace(/\.?$/, ".")}`]
      : [`Add your Enneagram type in Birth & Type to connect this geometric pattern to your core motivation.`];
    pat.partnerMirror = otherProfile
      ? `${partnerToken}'s ${otherProfile.items[pat.nodes[0]]?.signName || ""} ${otherProfile.items[pat.nodes[0]]?.name || "chart"} interacts directly with the degree zones of this pattern.`
      : "";
  }

  // 4. Build Wiring Cards for the "Personality & Drives" tab
  profile.wiringCards = buildWiringCards(profile, mbtiObj, ennObj, wingLabel, instObj);

  // 5. Hydrate Synastry links if Couple Mode bundle passed
  if (otherProfile && synastryBundle && Array.isArray(synastryBundle.synastryLinks)) {
    for (const link of synastryBundle.synastryLinks) {
      const itemA = profile.items[link.aNode];
      const itemB = otherProfile.items[link.bNode];
      const meta = ASPECT_META[link.aspectType] || ASPECT_META.Conjunction;
      link.tag = meta.friendlyTag;
      link.title = `${itemA.name} & ${itemB.name}: ${meta.friendlyTag} (${itemA.signName} / ${itemB.signName})`;
      const typoBridge = (profile.mbti && otherProfile.mbti)
        ? ` Combined with {{PERSON_A}}'s ${profile.mbti} and {{PERSON_B}}'s ${otherProfile.mbti} lenses, this aspect shapes how both of you trade ideas and pace shared decisions.`
        : "";
      link.body = `{{PERSON_A}}'s ${itemA.signLabel} ${itemA.name} (${itemA.house}H) forms a ${link.orb} ${link.aspectType.toLowerCase()} with {{PERSON_B}}'s ${itemB.signLabel} ${itemB.name} (${itemB.house}H). ${meta.plainHint} Together, {{PERSON_A}}'s ${itemA.shortRole.toLowerCase()} meets {{PERSON_B}}'s ${itemB.shortRole.toLowerCase()} with immediate recognition.${typoBridge}`;
    }
  }
}

function buildPartnerMirrorLine(item, otherProfile, partnerToken) {
  const otherSame = otherProfile.items[item.id];
  if (!otherSame) return "";
  // Find tightest cross-chart aspect to item
  let best = null;
  for (const cand of Object.values(otherProfile.items)) {
    if (cand.kind !== "planet" && cand.kind !== "angle") continue;
    let diff = Math.abs(item.lon - cand.lon) % 360;
    if (diff > 180) diff = 360 - diff;
    for (const [type, meta] of Object.entries(ASPECT_META)) {
      const orb = Math.abs(diff - meta.angle);
      if (orb <= 6.0 && (!best || orb < best.orb)) {
        best = { cand, type, orb, tag: meta.friendlyTag };
      }
    }
  }
  if (best) {
    return `Your ${item.signName} ${item.name} forms a tight ${best.type.toLowerCase()} (${best.orb.toFixed(1)}\u00B0 orb, ${best.tag.toLowerCase()}) with ${partnerToken}'s ${best.cand.signName} ${best.cand.name} (${best.cand.house}H), while ${partnerToken}'s own ${otherSame.name} sits in ${otherSame.signLabel} (${otherSame.house}H).`;
  }
  return `While your ${item.name} operates from ${item.signLabel} (${item.house}H), ${partnerToken}'s ${otherSame.name} sits in ${otherSame.signLabel} (${otherSame.house}H), pairing ${item.element} and ${otherSame.element} approaches to ${item.shortRole.toLowerCase()}.`;
}

function buildWiringCards(profile, mbtiObj, ennObj, wingLabel, instObj) {
  const cards = [];

  if (mbtiObj) {
    const roles = ["Dominant Lens", "Auxiliary Engine", "Tertiary Balance", "Inferior Anchor"];
    const defaultPlanets = ["sun", "mercury", "venus", "saturn"];
    mbtiObj.stack.forEach((fnCode, idx) => {
      const fn = FUNCTION_META[fnCode];
      const pId = fn.planetLinks.find(k => profile.items[k]) || defaultPlanets[idx];
      const pItem = profile.items[pId];
      cards.push({
        title: `${roles[idx].split(" ")[0]} ${fn.code} (${fn.name})`,
        badge: roles[idx],
        selectId: pId,
        astroLink: `${pItem.signLabel} ${pItem.name} (${ordinalHouse(pItem.house)})`,
        detail: `${fn.summary} In your chart, this maps cleanly onto ${pItem.signName} ${pItem.name} in the ${ordinalHouse(pItem.house)}, grounding ${fn.shortTag.toLowerCase()} in ${pItem.shortRole.toLowerCase()}.`
      });
    });
  } else {
    // Pure astrological Big Three cards when MBTI is skipped
    for (const [pId, label] of [["sun", "Core Vitality"], ["moon", "Emotional Rhythm"], ["mercury", "Cognitive Style"]]) {
      const p = profile.items[pId];
      cards.push({
        title: `${p.name} in ${p.signName}`,
        badge: label,
        selectId: pId,
        astroLink: `${p.signLabel} (${ordinalHouse(p.house)})`,
        detail: `${p.astro[0]}`
      });
    }
  }

  if (ennObj) {
    const corePlanetId = ennObj.planetLinks.find(k => profile.items[k]) || "mars";
    const cp = profile.items[corePlanetId];
    cards.push({
      title: `Enneagram ${wingLabel} (${ennObj.center} Center)`,
      badge: "Core Drive",
      selectId: corePlanetId,
      astroLink: `${cp.signLabel} ${cp.name} (${ordinalHouse(cp.house)})`,
      detail: `Core motivation centers on ${ennObj.coreDrive.toLowerCase().replace(/\.?$/, ".")} Paired with ${cp.signName} ${cp.name} in your ${ordinalHouse(cp.house)}, pressure converts into steady, self-directed action.`
    });
  }

  if (instObj) {
    const v = profile.items.venus;
    const m = profile.items.moon;
    cards.push({
      title: `Instinctual Stack: ${instObj.label}`,
      badge: "Instinctual Priority",
      selectId: "venus",
      astroLink: `${v.signName} Venus (${v.house}H) + ${m.signName} Moon (${m.house}H)`,
      detail: `${instObj.sub}. Your ${ordinalHouse(v.house)} ${v.signName} Venus and ${ordinalHouse(m.house)} ${m.signName} Moon show where relational bandwidth and daily comfort recharge fastest.`
    });
  }

  if (profile.patterns[0]) {
    const pat = profile.patterns[0];
    cards.push({
      title: `Chart Signature: ${pat.name}`,
      badge: pat.shortRole,
      selectId: pat.id,
      astroLink: pat.subtitle,
      detail: pat.astro[0]
    });
  }

  return cards;
}

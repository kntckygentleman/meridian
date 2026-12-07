// Single-source deterministic voice, anti-slop, anti-therapy-speak, anti-tabloid-Magi,
// and context-scoped jargon validator shared across browser, Cloudflare Worker, JXA pre-push, and Node 22 CI.

const HIDDEN_UNICODE_RE = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/;
const RAW_DASH_RE = /[\u2013\u2014]/;

// Negative-positive contrast frames (human-voice.md Section 2)
const CONTRAST_FRAME_RE = /\b(?:it'?s not\s+[^.,;\n]{1,55},\s*it'?s|it is not\s+[^.,;\n]{1,55},\s*it is|isn'?t just about\s+[^.,;\n]{1,55}[;,]\s*it'?s about|less like\s+[^.,;\n]{1,55},\s*(?:and\s+)?more like|you don'?t need\s+[^.,;\n]{1,50}[.,;]\s*you need|you do not need\s+[^.,;\n]{1,50}[.,;]\s*you need|rather than\s+[^.,;\n]{3,45},\s*(?:it'?s|it is|this is|you'?re|you are))\b/i;

// Standard AI filler + physics/corporate metaphors (core_hooks.py + verb leverage)
const BANNED_SLOP_RE = /\b(?:delve|delving|tapestry|testament|pivotal|crucial|underscore|underscores|foster|fostering|streamline|streamlined|seamless|seamlessly|paradigm|synergy|holistic|multifaceted|robust|nuanced|empower|empowers|empowering|guardrails|hygiene|overarching|flywheel|north star|connective tissue|load-bearing|sieve|unpack|double-click|move the needle|symphonic|battle-tested|leverag(?:e|es|ed|ing))\b/i;

// Mechanistic / circuit / server-rack metaphors for human minds and relationships
const MACHINE_PSYCH_RE = /\b(?:internal wire|single circuit|routed cleanly|channeled into|mechanics|bandwidth|operating system|firmware|hardwired|calibration|operational execution|internal logic audit|relational calibration|convergent foresight|lateral pattern-spotting|high-output engine|degree zones)\b/i;

// Soothing wellness / mindfulness-app therapy-speak cliches
const THERAPY_SPEAK_RE = /\b(?:gentle self-check|holding space|recharge zone|lean into|honor your|give yourself permission|sit with|sacred container)\b/i;

// Fortune-teller / horoscope mysticism cliches
const WOO_MYSTIC_RE = /\b(?:cosmic|soul contract|universe wants|vibrational|destined|divine blueprint|karmic|celestial download|twin flame|star-crossed)\b/i;

// Tabloid Magi sensations (strictly banned in both reading and pedagogy modes)
const TABLOID_MAGI_RE = /\b(?:cinderella\s+(?:linkage|transit|aspect|time|cycle)s?|heartbreak\s+(?:clash|transit|aspect)s?|nuclear\s+(?:clash|transit|aspect)s?|captivit(?:y|ies)|super\s+linkages?|golden\s+linkages?|silver\s+linkages?|romance\s+planets?|sexual\s+planets?)\b/i;

// Sycophantic openers and servile closers
const SYCOPHANTIC_OR_SERVILE_RE = /(?:^\s*(?:that'?s a (?:great|fantastic|wonderful|excellent) (?:point|question)|spot on[!.,]|you'?ve hit on something important))|(?:(?:let me know if there'?s anything else|feel free to reach out if you need anything)[!.]?\s*$)/i;

// Reading-only mid-sentence astrological, Magi, and typology shorthand (permitted in pills and pedagogy guides)
const PROSE_JARGON_RE = /(?:\b\d{1,2}H\b|\borbs?\b|\bcusps?\b|\bmodalit(?:y|ies)\b|\b(?:domicile|exalted|detriment)\b|\b(?:quincunx|declinations?|contra-parallels?|parallel\s+aspects?|heliocentric)\b|\b(?:Ni|Ne|Ti|Te|Fi|Fe|Si|Se)\b|\b(?:sp|sx|so)\/(?:sp|sx|so)\b|\b(?:1st|2nd|3rd|4th|dominant|auxiliary|tertiary|inferior)[- ]slot\b|in the part of your chart tied to)/;

const PILL_OR_HEADER_KEYS = new Set([
  "shortBadge",
  "badge",
  "title",
  "tag",
  "astroLink",
  "selectId",
  "id",
  "num",
  "pairLabel",
  "leftLabel",
  "rightLabel",
  "lensLabel",
  "roleLabel",
  "systemPills"
]);

export function sanitizeProsePunctuation(str) {
  if (typeof str !== "string") return str;
  return str
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "")
    .replace(/(\d)\s*[\u2013\u2014]\s*(\d)/g, "$1-$2")
    .replace(/\s*[\u2013\u2014]\s*/g, ", ")
    .replace(/,\s*,/g, ",")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function validateProse(text, { mode = "reading", field = "" } = {}) {
  if (typeof text !== "string" || !text.trim()) {
    return { ok: true };
  }
  if (HIDDEN_UNICODE_RE.test(text)) {
    return { ok: false, rule: "hidden_unicode", match: "zero-width/bidi", field };
  }
  if (RAW_DASH_RE.test(text)) {
    return { ok: false, rule: "em_or_en_dash", match: text.match(RAW_DASH_RE)[0], field };
  }
  const checks = [
    ["contrast_frame", CONTRAST_FRAME_RE],
    ["banned_slop", BANNED_SLOP_RE],
    ["machine_metaphor", MACHINE_PSYCH_RE],
    ["therapy_speak", THERAPY_SPEAK_RE],
    ["fortune_cookie", WOO_MYSTIC_RE],
    ["tabloid_magi", TABLOID_MAGI_RE],
    ["sycophantic_or_servile", SYCOPHANTIC_OR_SERVILE_RE]
  ];
  if (mode === "reading") {
    checks.push(["prose_jargon", PROSE_JARGON_RE]);
  }
  for (const [ruleName, rx] of checks) {
    const m = text.match(rx);
    if (m) {
      return { ok: false, rule: ruleName, match: m[0], field };
    }
  }
  return { ok: true };
}

export function filterReadingPayload(payload, { primaryKey = "overviewPortrait" } = {}) {
  if (!payload || typeof payload !== "object") {
    return { ok: false, primaryFailed: true, sanitized: null, violations: [{ rule: "invalid_object", field: "root" }] };
  }

  const violations = [];

  function walk(node, pathKey, parentKey) {
    if (typeof node === "string") {
      const cleaned = sanitizeProsePunctuation(node);
      const leafName = parentKey || pathKey;
      if (leafName === "selectId" || leafName === "id") return cleaned;
      const effMode = PILL_OR_HEADER_KEYS.has(leafName) ? "pedagogy" : "reading";
      const res = validateProse(cleaned, { mode: effMode, field: pathKey });
      if (!res.ok) {
        violations.push(res);
        return null;
      }
      return cleaned;
    }
    if (Array.isArray(node)) {
      const filtered = [];
      for (let i = 0; i < node.length; i++) {
        const v = walk(node[i], `${pathKey}[${i}]`, parentKey);
        if (v !== null && v !== undefined) {
          filtered.push(v);
        }
      }
      return filtered.length > 0 ? filtered : null;
    }
    if (node && typeof node === "object") {
      const out = {};
      for (const [k, val] of Object.entries(node)) {
        if (typeof val === "number" || typeof val === "boolean" || val === null) {
          out[k] = val;
          continue;
        }
        const v = walk(val, pathKey ? `${pathKey}.${k}` : k, k);
        out[k] = v;
      }
      return out;
    }
    return node;
  }

  const sanitized = walk(payload, "", "");
  const primaryVal = sanitized ? sanitized[primaryKey] : null;
  const primaryFailed = Boolean(
    primaryKey &&
    payload[primaryKey] !== undefined &&
    (primaryVal === null || (Array.isArray(primaryVal) && primaryVal.length === 0))
  );

  return {
    ok: !primaryFailed,
    primaryFailed,
    sanitized,
    violations
  };
}

export function checkStemRepetition(cardTexts, { windowWords = 5, maxCards = 2 } = {}) {
  const stemCardSets = new Map();
  for (let cardIdx = 0; cardIdx < cardTexts.length; cardIdx++) {
    const words = String(cardTexts[cardIdx] || "")
      .toLowerCase()
      .replace(/\{\{person_[ab]\}\}/g, "person")
      .replace(/[^a-z0-9\s']/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    const seenInCard = new Set();
    for (let i = 0; i + windowWords <= words.length; i++) {
      const stem = words.slice(i, i + windowWords).join(" ");
      if (seenInCard.has(stem)) continue;
      seenInCard.add(stem);
      if (!stemCardSets.has(stem)) stemCardSets.set(stem, []);
      stemCardSets.get(stem).push(cardIdx);
    }
  }
  for (const [stem, indices] of stemCardSets.entries()) {
    if (indices.length > maxCards) {
      return { ok: false, stem, count: indices.length, cardIndices: indices };
    }
  }
  return { ok: true };
}

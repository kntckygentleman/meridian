// Meridian v2 Cloudflare Worker: KV-Cached Gemini 4 Hydrogen Cross-System Synthesizer.
// Supports v2 scopes ("portrait" with Placidus/Whole-Sign vs zero-house Magi schema, and "couple")
// plus backward-compatible v1 scope ("profile") so live GitHub Pages v1 never breaks during local staging.
// Preserves GEMINI_API_KEY secret via keep_bindings: ["secret_text"] and enforces per-field voice-guard filtering.

import { filterReadingPayload } from "./voice-guard.js";

const DAILY_UNCACHED_CAP = 150;
const HOURLY_IP_CAP = 20;
const KV_TTL_SECONDS = 90 * 24 * 3600;
const NEGATIVE_TTL_SECONDS = 24 * 3600;
const MODEL_ID = "gemini-4-hydrogen";

export function isOriginAllowed(origin) {
  if (!origin) return false;
  if (origin === "https://kntckygentleman.github.io") return true;
  if (/^http:\/\/localhost(?::\d+)?$/.test(origin)) return true;
  if (/^http:\/\/127\.0\.0\.1(?::\d+)?$/.test(origin)) return true;
  return false;
}

function normalizeChartSystemCode(raw) {
  if (raw === "magi" || raw === "m") return "m";
  if (raw === "whole-sign" || raw === "w") return "w";
  return "p";
}

const BASE_VOICE_RULES = [
  "You write candid, observant, plain-English almanac readings across a kitchen table.",
  "Strict writing rules:",
  "1. Never use Unicode em dashes or en dashes anywhere. Use commas, periods, colons, or parentheses.",
  "2. Never use negative-positive contrast frames like 'It is not X, it is Y', 'less like X, more like Y', or 'rather than X, it is Y'. State directly how the placement behaves.",
  "3. Never use computer, circuit, or server metaphors for minds or relationships (no 'internal wire', 'circuit', 'mechanics', 'bandwidth', 'operating system', 'hardwired', 'calibration').",
  "4. Never use wellness therapy-speak ('holding space', 'lean into', 'honor your', 'sit with', 'gentle self-check') or fortune-teller cliches ('cosmic', 'karmic', 'soul contract', 'destined', 'twin flame').",
  "5. Never use tabloid Magi labels ('Cinderella linkage', 'Heartbreak clash', 'Nuclear clash', 'Captivity', 'Super linkage', 'romance planet').",
  "6. Keep raw shorthand codes out of prose sentences: never write '3H', 'orb', 'cusp', 'domicile', 'quincunx', 'declination', 'contra-parallel', 'heliocentric', 'Ni/Te/Ne/Ti/Fi/Fe/Si/Se', or 'sp/sx' inside paragraph text. Describe life areas, cognitive habits, and vertical or Sun-centered sky alignments in plain everyday English.",
  "7. Never invent personal names. Use '{{PERSON_A}}' for Person 1 and '{{PERSON_B}}' for Person 2 in Couple Mode."
].join("\n");

const ITEM_PATCH_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    astro: { type: "array", items: { type: "string" } },
    mbti: { type: "array", items: { type: "string" } },
    enneagram: { type: "array", items: { type: "string" } }
  },
  required: ["summary", "astro", "mbti", "enneagram"]
};

const WIRING_CARD_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    badge: { type: "string" },
    selectId: { type: "string" },
    astroLink: { type: "string" },
    detail: { type: "string" }
  },
  required: ["title", "badge", "selectId", "astroLink", "detail"]
};

// Focused v2 Standard Portrait Schema (Placidus / Whole-Sign / Solar)
const PORTRAIT_SCHEMA = {
  type: "object",
  properties: {
    shortBadge: { type: "string", description: "3 to 6 word plain-English character phrase" },
    overviewPortrait: {
      type: "array",
      items: { type: "string" },
      description: "2 candid plain-English paragraphs weaving Sun, Moon, Rising/Solar, Chart Ruler, and optional MBTI/Enneagram"
    },
    items: {
      type: "object",
      properties: {
        sun: ITEM_PATCH_SCHEMA,
        moon: ITEM_PATCH_SCHEMA,
        mercury: ITEM_PATCH_SCHEMA,
        venus: ITEM_PATCH_SCHEMA,
        mars: ITEM_PATCH_SCHEMA,
        jupiter: ITEM_PATCH_SCHEMA,
        saturn: ITEM_PATCH_SCHEMA,
        uranus: ITEM_PATCH_SCHEMA,
        neptune: ITEM_PATCH_SCHEMA,
        pluto: ITEM_PATCH_SCHEMA,
        chiron: ITEM_PATCH_SCHEMA,
        asc: ITEM_PATCH_SCHEMA,
        mc: ITEM_PATCH_SCHEMA
      },
      required: ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "chiron"]
    },
    wiringCards: {
      type: "array",
      items: WIRING_CARD_SCHEMA
    }
  },
  required: ["shortBadge", "overviewPortrait", "items", "wiringCards"]
};

// Zero-House / Zero-Angle v2 Magi Geometry Portrait Schema
const MAGI_PORTRAIT_SCHEMA = {
  type: "object",
  properties: {
    shortBadge: { type: "string", description: "3 to 6 word plain-English character phrase" },
    overviewPortrait: {
      type: "array",
      items: { type: "string" },
      description: "2 candid plain-English paragraphs weaving Sun, Moon, Sun-centered Earth, Chiron support, and optional MBTI/Enneagram with zero house assertions"
    },
    magiOverview: {
      type: "array",
      items: { type: "string" },
      description: "2 plain-English paragraphs summarizing symmetrical polygons, north-south sky alignments, Chiron links, and Saturn pacing"
    },
    items: {
      type: "object",
      properties: {
        sun: ITEM_PATCH_SCHEMA,
        earth: ITEM_PATCH_SCHEMA,
        moon: ITEM_PATCH_SCHEMA,
        mercury: ITEM_PATCH_SCHEMA,
        venus: ITEM_PATCH_SCHEMA,
        mars: ITEM_PATCH_SCHEMA,
        jupiter: ITEM_PATCH_SCHEMA,
        saturn: ITEM_PATCH_SCHEMA,
        uranus: ITEM_PATCH_SCHEMA,
        neptune: ITEM_PATCH_SCHEMA,
        pluto: ITEM_PATCH_SCHEMA,
        chiron: ITEM_PATCH_SCHEMA
      },
      required: ["sun", "earth", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "chiron"]
    },
    wiringCards: {
      type: "array",
      items: WIRING_CARD_SCHEMA
    }
  },
  required: ["shortBadge", "overviewPortrait", "magiOverview", "items", "wiringCards"]
};

function buildCoupleSchema(isMagi) {
  const mirrorProps = {
    sun: { type: "string" },
    moon: { type: "string" },
    mercury: { type: "string" },
    venus: { type: "string" },
    mars: { type: "string" },
    jupiter: { type: "string" },
    saturn: { type: "string" },
    uranus: { type: "string" },
    neptune: { type: "string" },
    pluto: { type: "string" },
    chiron: { type: "string" },
    ...(isMagi ? { earth: { type: "string" } } : { asc: { type: "string" }, mc: { type: "string" } })
  };
  const reqKeys = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "chiron"];
  return {
    type: "object",
    properties: {
      overview: {
        type: "array",
        items: { type: "string" },
        description: "2 plain-English relationship overview paragraphs using {{PERSON_A}} and {{PERSON_B}}"
      },
      ...(isMagi
        ? {
            magiCoupleOverview: {
              type: "array",
              items: { type: "string" },
              description: "2 plain-English paragraphs covering shared polygons, Chiron warmth, and Saturn pacing"
            }
          }
        : {}),
      mirrorsA: { type: "object", properties: mirrorProps, required: reqKeys },
      mirrorsB: { type: "object", properties: mirrorProps, required: reqKeys },
      synastryLinks: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string" },
            tag: { type: "string" },
            title: { type: "string" },
            body: { type: "string" }
          },
          required: ["id", "tag", "title", "body"]
        }
      }
    },
    required: ["overview", "mirrorsA", "mirrorsB", "synastryLinks"]
  };
}

// Legacy v1 Profile Schema retained so live GitHub Pages v1 continues working uninterrupted
const LEGACY_PROFILE_SCHEMA = {
  type: "object",
  properties: {
    shortBadge: { type: "string" },
    items: PORTRAIT_SCHEMA.properties.items,
    houses: {
      type: "array",
      items: {
        type: "object",
        properties: {
          num: { type: "integer" },
          summary: { type: "string" },
          astro: { type: "array", items: { type: "string" } },
          mbti: { type: "array", items: { type: "string" } },
          enneagram: { type: "array", items: { type: "string" } }
        },
        required: ["num", "summary", "astro", "mbti", "enneagram"]
      }
    },
    patterns: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          summary: { type: "string" },
          astro: { type: "array", items: { type: "string" } },
          mbti: { type: "array", items: { type: "string" } },
          enneagram: { type: "array", items: { type: "string" } }
        },
        required: ["id", "summary", "astro", "mbti", "enneagram"]
      }
    },
    wiringCards: { type: "array", items: WIRING_CARD_SCHEMA }
  },
  required: ["shortBadge", "items", "houses", "patterns", "wiringCards"]
};

function corsHeaders(origin) {
  const allow = isOriginAllowed(origin) ? origin : "https://kntckygentleman.github.io";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function jsonResp(obj, status, origin) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(origin)
    }
  });
}

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function extractModelText(interactionJson) {
  if (typeof interactionJson?.output_text === "string" && interactionJson.output_text.trim()) {
    return interactionJson.output_text.trim();
  }
  const steps = Array.isArray(interactionJson?.steps) ? interactionJson.steps : [];
  const chunks = [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const s = steps[i];
    if (s?.type === "model_output" && Array.isArray(s.content)) {
      const partTxt = s.content
        .filter(c => c?.type === "text" && typeof c.text === "string")
        .map(c => c.text)
        .join("");
      if (partTxt) chunks.unshift(partTxt);
    } else if (chunks.length > 0) {
      break;
    }
  }
  return chunks.join("").trim();
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return jsonResp(
        {
          ok: true,
          service: "meridian-synth",
          version: 2,
          model: MODEL_ID,
          kvBound: Boolean(env.NATAL_KV),
          geminiConfigured: Boolean(env.GEMINI_API_KEY)
        },
        200,
        origin
      );
    }

    if (request.method !== "POST" || url.pathname !== "/v1/synthesize") {
      return jsonResp({ ok: false, reason: "not_found" }, 404, origin);
    }

    if (!isOriginAllowed(origin)) {
      return jsonResp({ ok: false, reason: "origin_not_allowed" }, 403, origin);
    }

    const rawBody = await request.text();
    if (rawBody.length > 42000) {
      return jsonResp({ ok: false, reason: "payload_too_large" }, 413, origin);
    }

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch (_e) {
      return jsonResp({ ok: false, reason: "invalid_json" }, 400, origin);
    }

    const rawScope = body?.scope;
    const scope = rawScope === "couple" ? "couple" : rawScope === "portrait" ? "portrait" : "profile";
    if (scope === "couple" && (!body?.profileA?.bodies || !body?.profileB?.bodies)) {
      return jsonResp({ ok: false, reason: "invalid_payload" }, 400, origin);
    }
    if ((scope === "portrait" || scope === "profile") && !body?.profile?.bodies) {
      return jsonResp({ ok: false, reason: "invalid_payload" }, 400, origin);
    }

    const csCode = normalizeChartSystemCode(
      body?.chartSystem || body?.profile?.chartSystem || body?.profileA?.chartSystem || body?.profile?.houseSystem
    );
    const isMagi = csCode === "m";
    const relCtx = body?.relationshipContext === "platonic" || body?.relationshipContext === "professional"
      ? body.relationshipContext
      : "romantic";

    const canonicalObj = scope === "couple"
      ? {
          v: 2,
          scope,
          cs: csCode,
          ...(relCtx !== "romantic" ? { rc: relCtx } : {}),
          profileA: body.profileA,
          profileB: body.profileB,
          synLinks: body.synLinks,
          magiCouple: body.magiCouple || null
        }
      : scope === "portrait"
        ? { v: 2, scope, cs: csCode, profile: body.profile }
        : { v: 1, scope: "profile", profile: body.profile };

    const serverHash = (await sha256Hex(JSON.stringify(canonicalObj))).slice(0, 40);
    const kvKey = scope === "profile"
      ? `synth:v1:profile:${serverHash}`
      : scope === "couple" && relCtx !== "romantic"
        ? `synth:v2:${scope}:${csCode}:${relCtx}:${serverHash}`
        : `synth:v2:${scope}:${csCode}:${serverHash}`;

    // 1. Check KV Cache first (ZERO KV writes on cache hits!)
    if (env.NATAL_KV) {
      const hit = await env.NATAL_KV.get(kvKey, "json");
      if (hit) {
        if (hit.rejected === true) {
          return jsonResp({ ok: false, reason: "voice_filtered_cached" }, 200, origin);
        }
        return jsonResp({ ok: true, cached: true, data: hit }, 200, origin);
      }
    }

    if (!env.GEMINI_API_KEY) {
      return jsonResp({ ok: false, reason: "gemini_key_not_configured" }, 200, origin);
    }

    // 2. Enforce Hashed-IP Hourly Limit (20/hr) + Daily Global Cap (150/day) on Uncached Misses Only
    if (env.NATAL_KV) {
      const nowIso = new Date().toISOString();
      const dayKey = `quota:${nowIso.slice(0, 10)}`;
      const clientIp = request.headers.get("CF-Connecting-IP") || "local";
      const ipBucket = (await sha256Hex(`${clientIp}:${nowIso.slice(0, 13)}`)).slice(0, 20);
      const ipKey = `ipquota:${ipBucket}`;

      const [usedDayStr, usedIpStr] = await Promise.all([
        env.NATAL_KV.get(dayKey),
        env.NATAL_KV.get(ipKey)
      ]);
      const usedToday = Number(usedDayStr || "0");
      const usedIp = Number(usedIpStr || "0");

      if (usedIp >= HOURLY_IP_CAP) {
        return jsonResp({ ok: false, reason: "ip_hourly_cap_reached" }, 200, origin);
      }
      if (usedToday >= DAILY_UNCACHED_CAP) {
        return jsonResp({ ok: false, reason: "daily_cap_reached" }, 200, origin);
      }

      await Promise.all([
        env.NATAL_KV.put(ipKey, String(usedIp + 1), { expirationTtl: 7200 }),
        env.NATAL_KV.put(dayKey, String(usedToday + 1), { expirationTtl: 172800 })
      ]);
    }

    // 3. Build Prompt & Schema for Gemini 4 Hydrogen (Interactions API v1, store: false)
    let systemInstruction = BASE_VOICE_RULES;
    let prompt = "";
    let schema = PORTRAIT_SCHEMA;
    let primaryKey = "overviewPortrait";

    if (scope === "couple") {
      primaryKey = "overview";
      schema = buildCoupleSchema(isMagi);
      if (isMagi) {
        systemInstruction += "\n8. Chart system is House-Free Magi Geometry: never mention houses, Ascendant, or Midheaven. Focus on tight three-degree planetary angles, north-south sky latitudes, Sun-centered alignments, supportive Chiron warmth, and non-fatalistic Saturn pacing.";
      }
      const ctxInstruction = relCtx === "professional"
        ? "Relationship context: Professional collaboration (coworkers, co-founders, creative collaborators). Focus strictly on decision speed, clear ownership, candid feedback, and deadline execution. NEVER use romantic framing, dating terms, affection, home life, or call collaborators 'partners'."
        : relCtx === "platonic"
          ? "Relationship context: Platonic friendship or family bond. Focus strictly on conversation flow, humor, reliability, shared interests, and low-pressure loyalty. NEVER use romantic framing, attraction, dating, home-life intimacy, or call friends 'partners'."
          : "Relationship context: Romantic partners. Ground observations in mutual affection, chemistry, shared home rhythm, and emotional repair after conflict.";
      prompt = [
        "Write a candid, plain-English relationship synthesis for {{PERSON_A}} and {{PERSON_B}}.",
        ctxInstruction,
        "Keep every paragraph free of astrological or MBTI code abbreviations in mid-sentence.",
        "Input JSON:",
        JSON.stringify({
          chartSystem: isMagi ? "magi" : csCode === "w" ? "whole-sign" : "placidus",
          relationshipContext: relCtx,
          profileA: body.profileA,
          profileB: body.profileB,
          synLinks: body.synLinks,
          ...(body.magiCouple ? { magiCouple: body.magiCouple } : {})
        })
      ].join("\n");
    } else if (scope === "portrait") {
      primaryKey = "overviewPortrait";
      schema = isMagi ? MAGI_PORTRAIT_SCHEMA : PORTRAIT_SCHEMA;
      if (isMagi) {
        systemInstruction += "\n8. Chart system is House-Free Magi Geometry: NEVER mention houses (1st..12th), Ascendant, Rising sign, or Midheaven anywhere. Focus on three-degree longitudes, north-south sky alignments, Sun-centered Earth, symmetrical polygons, Chiron support, and grounded Saturn standards.";
      }
      prompt = [
        isMagi
          ? "Synthesize a house-free multi-dimensional portrait for this chart (overviewPortrait, magiOverview, per-planet items including earth, and 5 wiringCards)."
          : "Synthesize a grounded personal portrait for this chart (2-paragraph overviewPortrait, concise per-placement items, and 5 wiringCards).",
        "Describe life areas and thinking habits in plain everyday English without shorthand codes in prose.",
        "Input JSON:",
        JSON.stringify(body.profile)
      ].join("\n");
    } else {
      primaryKey = "shortBadge";
      schema = LEGACY_PROFILE_SCHEMA;
      prompt = [
        "Synthesize a complete personal natal and personality almanac for this chart.",
        "Input JSON:",
        JSON.stringify(body.profile)
      ].join("\n");
    }

    const geminiResp = await fetch("https://generativelanguage.googleapis.com/v1/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY
      },
      body: JSON.stringify({
        model: MODEL_ID,
        store: false,
        system_instruction: systemInstruction,
        input: prompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema
        }
      })
    });

    if (!geminiResp.ok) {
      return jsonResp({ ok: false, reason: `upstream_${geminiResp.status}` }, 200, origin);
    }

    const interactionJson = await geminiResp.json();
    const rawOut = extractModelText(interactionJson);
    if (!rawOut) {
      return jsonResp({ ok: false, reason: "empty_model_output" }, 200, origin);
    }

    let parsed;
    try {
      parsed = JSON.parse(rawOut);
    } catch (_e) {
      return jsonResp({ ok: false, reason: "invalid_model_json" }, 200, origin);
    }

    // 4. Per-Field Deterministic Voice-Guard Filter + 24h Negative KV Cache on Primary Failure
    const checked = filterReadingPayload(parsed, { primaryKey });
    if (!checked.ok || !checked.sanitized) {
      if (env.NATAL_KV) {
        await env.NATAL_KV.put(kvKey, JSON.stringify({ rejected: true }), { expirationTtl: NEGATIVE_TTL_SECONDS });
      }
      return jsonResp({ ok: false, reason: "voice_guard_rejected" }, 200, origin);
    }

    if (env.NATAL_KV) {
      await env.NATAL_KV.put(kvKey, JSON.stringify(checked.sanitized), { expirationTtl: KV_TTL_SECONDS });
    }

    return jsonResp({ ok: true, cached: false, data: checked.sanitized }, 200, origin);
  }
};

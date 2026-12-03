// Meridian Cloudflare Worker: KV-Cached Gemini 4 Hydrogen Cross-System Synthesizer.
// Secrets required on Worker: GEMINI_API_KEY (encrypted Worker secret, never in Git).
// KV Binding: NATAL_KV -> MERIDIAN_KV namespace.

const ALLOWED_ORIGINS = new Set([
  "https://kntckygentleman.github.io"
]);

const DAILY_UNCACHED_CAP = 150;
const KV_TTL_SECONDS = 90 * 24 * 3600;
const MODEL_ID = "gemini-4-hydrogen";

const SYSTEM_INSTRUCTION = [
  "You write concise, perceptive, grounded almanac readings that weave Western tropical natal chart placements with Myers-Briggs cognitive functions and Enneagram core drives.",
  "Voice rules:",
  "1. Write like an articulate, observant human colleague. Avoid fortune-teller mysticism, vague flattery, and generic horoscopes.",
  "2. Never use em dashes or en dashes anywhere. Use commas, colons, periods, or parentheses.",
  "3. Never use contrast frames such as 'It is not X, it is Y' or 'less like X, more like Y'. State directly how the placement operates.",
  "4. Avoid filler words: delve, crucial, pivotal, tapestry, testament, underscore, foster, streamline, robust, seamless, paradigm, synergy, holistic, multifaceted, nuanced, empower, overarching.",
  "5. Never invent personal names. Use '{{PERSON_A}}' for Person 1 and '{{PERSON_B}}' for Person 2 when referring to people in Couple Mode.",
  "6. When mbti or ennCore is null, focus those paragraphs on practical cognitive style or core motivation inferred honestly from the chart and note gently that adding MBTI or Enneagram in Birth & Type sharpens that lens."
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

const PROFILE_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    shortBadge: { type: "string", description: "3 to 6 word archetype phrase" },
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
      required: ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "chiron", "asc", "mc"]
    },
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
    wiringCards: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          badge: { type: "string" },
          selectId: { type: "string" },
          astroLink: { type: "string" },
          detail: { type: "string" }
        },
        required: ["title", "badge", "selectId", "astroLink", "detail"]
      }
    }
  },
  required: ["shortBadge", "items", "houses", "patterns", "wiringCards"]
};

const COUPLE_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    mirrorsA: {
      type: "object",
      properties: {
        sun: { type: "string" }, moon: { type: "string" }, mercury: { type: "string" },
        venus: { type: "string" }, mars: { type: "string" }, jupiter: { type: "string" },
        saturn: { type: "string" }, uranus: { type: "string" }, neptune: { type: "string" },
        pluto: { type: "string" }, chiron: { type: "string" }, asc: { type: "string" }, mc: { type: "string" }
      },
      required: ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "chiron", "asc", "mc"]
    },
    mirrorsB: {
      type: "object",
      properties: {
        sun: { type: "string" }, moon: { type: "string" }, mercury: { type: "string" },
        venus: { type: "string" }, mars: { type: "string" }, jupiter: { type: "string" },
        saturn: { type: "string" }, uranus: { type: "string" }, neptune: { type: "string" },
        pluto: { type: "string" }, chiron: { type: "string" }, asc: { type: "string" }, mc: { type: "string" }
      },
      required: ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "chiron", "asc", "mc"]
    },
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
  required: ["mirrorsA", "mirrorsB", "synastryLinks"]
};

function corsHeaders(origin) {
  const allow = ALLOWED_ORIGINS.has(origin) ? origin : "https://kntckygentleman.github.io";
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

    if (!origin || !ALLOWED_ORIGINS.has(origin)) {
      return jsonResp({ ok: false, reason: "origin_not_allowed" }, 403, origin);
    }

    const rawBody = await request.text();
    if (rawBody.length > 36000) {
      return jsonResp({ ok: false, reason: "payload_too_large" }, 413, origin);
    }

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch (_e) {
      return jsonResp({ ok: false, reason: "invalid_json" }, 400, origin);
    }

    const scope = body?.scope === "couple" ? "couple" : "profile";
    if (scope === "couple" && (!body?.profileA?.bodies || !body?.profileB?.bodies)) {
      return jsonResp({ ok: false, reason: "invalid_payload" }, 400, origin);
    }
    if (scope === "profile" && !body?.profile?.bodies) {
      return jsonResp({ ok: false, reason: "invalid_payload" }, 400, origin);
    }
    const canonicalObj = scope === "couple"
      ? { v: 1, scope, profileA: body.profileA, profileB: body.profileB, synLinks: body.synLinks }
      : { v: 1, scope, profile: body.profile };
    const serverHash = (await sha256Hex(JSON.stringify(canonicalObj))).slice(0, 40);
    const kvKey = `synth:v1:${scope}:${serverHash}`;

    // 1. Check KV Cache first (0 Gemini API tokens)
    if (env.NATAL_KV) {
      const hit = await env.NATAL_KV.get(kvKey, "json");
      if (hit) {
        return jsonResp({ ok: true, cached: true, data: hit }, 200, origin);
      }
    }

    if (!env.GEMINI_API_KEY) {
      return jsonResp({ ok: false, reason: "gemini_key_not_configured" }, 200, origin);
    }

    // 2. Enforce Daily Global Circuit Breaker in KV
    const dayKey = `quota:${new Date().toISOString().slice(0, 10)}`;
    let usedToday = 0;
    if (env.NATAL_KV) {
      usedToday = Number((await env.NATAL_KV.get(dayKey)) || "0");
      if (usedToday >= DAILY_UNCACHED_CAP) {
        return jsonResp({ ok: false, reason: "daily_cap_reached" }, 200, origin);
      }
      await env.NATAL_KV.put(dayKey, String(usedToday + 1), { expirationTtl: 172800 });
    }

    // 3. Build Prompt & Schema for Gemini 4 Hydrogen (Interactions API v1, store: false)
    const prompt = scope === "couple"
      ? [
          "Synthesize cross-chart relationship dynamics and per-placement partner mirrors for {{PERSON_A}} and {{PERSON_B}}.",
          "Write specific, grounded observations tying exact sign/house/aspect geometry to their MBTI cognitive functions and Enneagram drives.",
          "Input JSON:",
          JSON.stringify({ profileA: body.profileA, profileB: body.profileB, synLinks: body.synLinks })
        ].join("\n")
      : [
          "Synthesize a complete personal natal & typology almanac for this chart.",
          "For each planet/angle, provide 1-2 crisp paragraphs for astro, 1-2 for mbti, and 1-2 for enneagram. For each of the 12 houses (num 1..12) and each pattern, provide concise specific synthesis. Include 5 to 6 wiringCards mapping cognitive stack, Enneagram drive, and chart geometry (selectId must be a planet id like 'sun'/'mars', 'house-1'..'house-12', or pattern id).",
          "Input JSON:",
          JSON.stringify(body.profile)
        ].join("\n");

    const schema = scope === "couple" ? COUPLE_RESPONSE_SCHEMA : PROFILE_RESPONSE_SCHEMA;

    const geminiResp = await fetch("https://generativelanguage.googleapis.com/v1/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY
      },
      body: JSON.stringify({
        model: MODEL_ID,
        store: false,
        system_instruction: SYSTEM_INSTRUCTION,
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

    if (env.NATAL_KV) {
      await env.NATAL_KV.put(kvKey, JSON.stringify(parsed), { expirationTtl: KV_TTL_SECONDS });
    }

    return jsonResp({ ok: true, cached: false, data: parsed }, 200, origin);
  }
};

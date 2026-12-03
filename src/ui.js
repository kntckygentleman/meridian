// Meridian UI Controller: Solo & Couple Modes, Interactive SVG Natal & Synastry Wheels,
// Progressive 4-Control Setup Modal, UTC Offset Pill, and Live Gemini 4 Hydrogen Upgrade.

import {
  PLANET_META,
  SIGNS,
  computeBodies,
  formatLon,
  formatUtcOffset,
  normalizeDeg,
  resolveBirthUtc
} from "./ephemeris.js";
import { computeAnglesAndHouses } from "./houses.js";
import {
  ASPECT_META,
  PLANET_IDS,
  computeNatalAspects,
  computeSynastryPairs,
  detectSignaturePatterns
} from "./patterns.js";
import {
  ENNEAGRAM_CORES,
  INSTINCT_STACKS,
  MBTI_TYPES,
  WING_HINTS,
  describeDriveHeadline,
  describeMindHeadline,
  describeTypologyBadge
} from "./typology.js";
import { applyBaselineSynthesis } from "./fallback-synthesis.js";
import {
  decodeShareFragment,
  encodeShareFragment,
  fetchCoupleSynthesis,
  fetchProfileSynthesis,
  interpolateNames,
  mergeAiCoupleData,
  mergeAiProfileData
} from "./api.js";

const STORAGE_KEY = "meridian_almanac_state_v1";

const ELEMENT_COLOR_VAR = {
  Fire: "--fire",
  Earth: "--earth",
  Air: "--air",
  Water: "--water"
};

const appData = {
  chironTable: null,
  cities: [],
  samples: null
};

const state = {
  mode: "solo", // "solo" | "couple"
  activeSlot: "a", // "a" | "b"
  tab: "wheel", // "wheel" | "houses" | "wiring" | "synastry"
  selectedId: "sun",
  pickerGroup: "planets",
  aspectFilter: "patterns",
  synastryId: "syn-1",
  showKey: false,
  theme: "night",
  synthStatus: "ready", // "ready" | "weaving" | "ai_live" | "baseline"
  inputA: null,
  inputB: null,
  profileA: null,
  profileB: null,
  synastry: null,
  modalOpen: false,
  modalMode: "solo",
  modalSlot: "a",
  draftA: null,
  draftB: null,
  showMbtiHelper: false
};

function escHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escAttr(str) {
  return escHtml(str);
}

function cloneObj(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function defaultBlankInput(label) {
  return {
    label,
    dateStr: "1995-06-21",
    timeStr: "12:00",
    timeUnknown: true,
    cityLabel: "",
    lat: 40.7128,
    lon: -74.006,
    ianaTz: "America/New_York",
    manualOffsetMinutes: null,
    houseSystem: "whole-sign",
    mbti: "",
    ennCore: null,
    ennWing: "",
    instinct: ""
  };
}

function showToast(msg) {
  const el = document.getElementById("toastBanner");
  if (!el) return;
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add("hidden"), 3200);
}

// Build complete astronomical profile object from user input
function buildAstronomicalProfile(id, rawInput) {
  const Astronomy = window.Astronomy;
  const resolved = resolveBirthUtc({
    dateStr: rawInput.dateStr,
    timeStr: rawInput.timeStr,
    timeUnknown: rawInput.timeUnknown,
    ianaTz: rawInput.ianaTz,
    manualOffsetMinutes: rawInput.manualOffsetMinutes
  });

  const bodies = computeBodies(Astronomy, resolved.utcDate, appData.chironTable);
  const houseBundle = computeAnglesAndHouses(Astronomy, resolved.utcDate, {
    latDeg: Number(rawInput.lat) || 0,
    lonEastDeg: Number(rawInput.lon) || 0,
    houseSystem: rawInput.houseSystem || "whole-sign",
    timeUnknown: Boolean(rawInput.timeUnknown),
    bodies
  });

  const items = {
    ...bodies,
    asc: houseBundle.ascItem,
    mc: houseBundle.mcItem
  };

  const aspects = computeNatalAspects(items);
  const patterns = detectSignaturePatterns(items, houseBundle.houses, aspects);

  const dateFmt = formatFriendlyDate(rawInput.dateStr);
  const birthParts = [`Born ${dateFmt}`];
  if (rawInput.timeUnknown) {
    birthParts.push("Solar Whole-Sign Chart (birth time omitted)");
  } else {
    birthParts.push(`at ${rawInput.timeStr || "12:00"} (${resolved.offsetLabel})`);
    if (rawInput.cityLabel) birthParts.push(rawInput.cityLabel);
  }

  return {
    id,
    name: (rawInput.label || "").trim() || (id === "a" ? "Person 1" : "Person 2"),
    shortBadge: describeTypologyBadge(rawInput.mbti, rawInput.ennCore, rawInput.ennWing, rawInput.instinct),
    birth: birthParts.join(" \u00B7 "),
    timeUnknown: Boolean(rawInput.timeUnknown),
    effectiveHouseSystem: houseBundle.effectiveHouseSystem,
    mbti: rawInput.mbti || "",
    ennCore: rawInput.ennCore ? Number(rawInput.ennCore) : null,
    ennWing: rawInput.ennWing || "",
    instinct: rawInput.instinct || "",
    mindHeadline: describeMindHeadline(rawInput.mbti),
    driveHeadline: describeDriveHeadline(rawInput.ennCore, rawInput.ennWing, rawInput.instinct),
    ascDeg: houseBundle.ascDeg,
    mcDeg: houseBundle.mcDeg,
    cusps: houseBundle.cusps,
    items,
    houses: houseBundle.houses,
    aspects,
    patterns,
    wiringCards: []
  };
}

function formatFriendlyDate(dateStr) {
  const [y, m, d] = String(dateStr || "").split("-").map(Number);
  if (!y || !m || !d) return dateStr || "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[(m - 1) % 12]} ${d}, ${y}`;
}

let activeSynthRunId = 0;

async function recomputeAllAndSynthesize({ save = true } = {}) {
  state.profileA = buildAstronomicalProfile("a", state.inputA);
  if (state.mode === "couple" && state.inputB) {
    state.profileB = buildAstronomicalProfile("b", state.inputB);
    state.synastry = computeSynastryPairs(state.profileA, state.profileB);
    applyBaselineSynthesis(state.profileA, state.profileB, state.synastry);
    applyBaselineSynthesis(state.profileB, state.profileA, null);
  } else {
    state.mode = "solo";
    state.activeSlot = "a";
    if (state.tab === "synastry") state.tab = "wheel";
    state.profileB = null;
    state.synastry = null;
    applyBaselineSynthesis(state.profileA, null, null);
  }

  if (save) persistState();

  const runId = ++activeSynthRunId;
  state.synthStatus = "weaving";
  renderAll();

  try {
    if (state.mode === "solo") {
      const resA = await fetchProfileSynthesis(state.profileA);
      if (runId !== activeSynthRunId) return;
      if (resA.ok && resA.data) {
        mergeAiProfileData(state.profileA, resA.data);
        state.synthStatus = "ai_live";
      } else {
        state.synthStatus = "baseline";
      }
    } else {
      const [resA, resB, resC] = await Promise.all([
        fetchProfileSynthesis(state.profileA),
        fetchProfileSynthesis(state.profileB),
        fetchCoupleSynthesis(state.profileA, state.profileB, state.synastry)
      ]);
      if (runId !== activeSynthRunId) return;
      let anyAi = false;
      if (resA.ok && resA.data) {
        mergeAiProfileData(state.profileA, resA.data);
        anyAi = true;
      }
      if (resB.ok && resB.data) {
        mergeAiProfileData(state.profileB, resB.data);
        anyAi = true;
      }
      if (resC.ok && resC.data) {
        mergeAiCoupleData(state.profileA, state.profileB, state.synastry, resC.data);
        anyAi = true;
      }
      state.synthStatus = anyAi ? "ai_live" : "baseline";
    }
  } catch (_e) {
    if (runId !== activeSynthRunId) return;
    state.synthStatus = "baseline";
  }

  renderAll();
}

function persistState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        mode: state.mode,
        theme: state.theme,
        inputA: state.inputA,
        inputB: state.inputB
      })
    );
  } catch (_e) {
    // Ignore private-browsing storage restrictions
  }
}

function getActiveProfile() {
  return state.mode === "couple" && state.activeSlot === "b" && state.profileB
    ? state.profileB
    : state.profileA;
}

function getOtherProfile() {
  if (state.mode !== "couple" || !state.profileB) return null;
  return state.activeSlot === "a" ? state.profileB : state.profileA;
}

function resolveSelectedItem(profile, id) {
  if (profile.items[id]) return profile.items[id];
  const h = profile.houses.find(x => x.id === id);
  if (h) return h;
  const p = profile.patterns.find(x => x.id === id);
  if (p) return p;
  return profile.items.sun;
}

// SVG Coordinate Geometry
function screenAngleDeg(lon, ascDeg) {
  return normalizeDeg(180 - (lon - ascDeg));
}

function polar(cx, cy, r, lon, ascDeg) {
  const rad = (screenAngleDeg(lon, ascDeg) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function wedgePath(cx, cy, rIn, rOut, startLon, endLon, ascDeg) {
  const span = normalizeDeg(endLon - startLon);
  const largeArc = span > 180 ? 1 : 0;
  const p1 = polar(cx, cy, rOut, startLon, ascDeg);
  const p2 = polar(cx, cy, rOut, endLon, ascDeg);
  const p3 = polar(cx, cy, rIn, endLon, ascDeg);
  const p4 = polar(cx, cy, rIn, startLon, ascDeg);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOut} ${rOut} 0 ${largeArc} 0 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rIn} ${rIn} 0 ${largeArc} 1 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z"
  ].join(" ");
}

function computeDisplayPositions(planetItems) {
  const list = planetItems.map(p => ({ id: p.id, lon: p.lon, dispLon: p.lon, trackR: 196 }));
  list.sort((a, b) => a.lon - b.lon);
  const minSep = 11.8;
  for (let pass = 0; pass < 8; pass++) {
    for (let i = 0; i < list.length; i++) {
      const cur = list[i];
      const nxt = list[(i + 1) % list.length];
      const gap = normalizeDeg(nxt.dispLon - cur.dispLon);
      if (gap < minSep) {
        const push = (minSep - gap) / 2;
        cur.dispLon = normalizeDeg(cur.dispLon - push);
        nxt.dispLon = normalizeDeg(nxt.dispLon + push);
      }
    }
  }
  for (let i = 0; i < list.length; i++) {
    const prev = list[(i - 1 + list.length) % list.length];
    const cur = list[i];
    if (normalizeDeg(cur.lon - prev.lon) < 7) {
      cur.trackR = prev.trackR === 198 ? 168 : 198;
    }
  }
  const map = {};
  for (const item of list) map[item.id] = item;
  return map;
}

// Render Header & Portrait Strip
function renderHeader() {
  const shell = document.getElementById("appShell");
  shell.setAttribute("data-theme", state.theme);

  const p = getActiveProfile();
  document.getElementById("headerBadge").textContent = `${p.name} \u00B7 ${p.shortBadge}`;
  document.getElementById("birthSubtitle").textContent = p.birth;

  const statusChip = document.getElementById("synthStatusChip");
  if (state.synthStatus === "weaving") {
    statusChip.textContent = "Weaving Gemini Reading...";
    statusChip.classList.remove("hidden");
  } else if (state.synthStatus === "ai_live") {
    statusChip.textContent = "Gemini Synthesis Active";
    statusChip.classList.remove("hidden");
  } else {
    statusChip.classList.add("hidden");
  }

  // Mode toggle buttons
  document.getElementById("modeSoloBtn").className = `seg-btn ${state.mode === "solo" ? "active" : ""}`;
  document.getElementById("modeCoupleBtn").className = `seg-btn ${state.mode === "couple" ? "active" : ""}`;

  // Person switcher (only visible in Couple Mode)
  const switcherWrap = document.getElementById("personSwitcherWrap");
  if (state.mode === "couple" && state.profileB) {
    switcherWrap.classList.remove("hidden");
    const pA = state.profileA;
    const pB = state.profileB;
    const subA = pA.timeUnknown ? pA.items.sun.signName : `${pA.items.asc.signName} / ${pA.items.sun.signName}`;
    const subB = pB.timeUnknown ? pB.items.sun.signName : `${pB.items.asc.signName} / ${pB.items.sun.signName}`;
    switcherWrap.innerHTML = `
      <button type="button" data-action="switch-slot" data-slot="a" class="seg-btn ${state.activeSlot === "a" ? "active" : ""}">
        ${escHtml(pA.name)} <span style="opacity:0.8;font-weight:400;">\u00B7 ${escHtml(subA)}</span>
      </button>
      <button type="button" data-action="switch-slot" data-slot="b" class="seg-btn ${state.activeSlot === "b" ? "active" : ""}">
        ${escHtml(pB.name)} <span style="opacity:0.8;font-weight:400;">\u00B7 ${escHtml(subB)}</span>
      </button>
    `;
  } else {
    switcherWrap.classList.add("hidden");
    switcherWrap.innerHTML = "";
  }

  // Theme button
  document.getElementById("themeIcon").textContent = state.theme === "night" ? "\u2600" : "\u263E";
  document.getElementById("themeLabel").textContent = state.theme === "night" ? "Parchment" : "Night Sky";

  // Portrait Strip
  const risingLabel = p.timeUnknown
    ? `Solar Sign: ${p.items.sun.signName}`
    : `Rising: ${p.items.asc.signLabel.split("(")[0].trim()}`;

  document.getElementById("portraitStrip").innerHTML = `
    <div class="big-three-row">
      <span class="kicker-upper">Big Three</span>
      <button type="button" data-action="inspect-item" data-id="asc" class="almanac-pill mini-pill">${escHtml(risingLabel)}</button>
      <button type="button" data-action="inspect-item" data-id="sun" class="almanac-pill mini-pill">\u2609 Sun: ${escHtml(p.items.sun.signLabel.split("(")[0].trim())}</button>
      <button type="button" data-action="inspect-item" data-id="moon" class="almanac-pill mini-pill">\u263D Moon: ${escHtml(p.items.moon.signLabel.split("(")[0].trim())}${p.timeUnknown ? " (\u00B16\u00B0)" : ""}</button>
    </div>
    <div class="typology-summary-row">
      <div><strong style="color: var(--air);">Mind:</strong> <span>${escHtml(p.mindHeadline)}</span></div>
      <div><strong style="color: var(--accent);">Drive:</strong> <span>${escHtml(p.driveHeadline)}</span></div>
    </div>
  `;

  // Navigation Tabs (3 in Solo Mode, 4 in Couple Mode)
  const tabs = [
    { id: "wheel", label: "Interactive Chart" },
    { id: "houses", label: "All 12 Houses" },
    { id: "wiring", label: "Personality & Drives" }
  ];
  if (state.mode === "couple" && state.profileB) {
    tabs.push({
      id: "synastry",
      label: `${ state.profileA.name } & ${ state.profileB.name } Together`
    });
  }

  document.getElementById("tabsNav").innerHTML = tabs
    .map(
      t => `
      <button type="button" data-action="set-tab" data-tab="${t.id}"
        class="tab-btn ${state.tab === t.id ? "almanac-pill-active" : "almanac-pill"}">
        ${escHtml(t.label)}
      </button>
    `
    )
    .join("");
}

function renderNatalWheelSVG(profile) {
  const cx = 325;
  const cy = 325;
  const asc = profile.ascDeg;
  const cusps = profile.cusps;
  const selected = resolveSelectedItem(profile, state.selectedId);
  const allAspects = profile.aspects;

  const focusNodes = new Set();
  let focusHouseNum = null;
  if (selected.kind === "planet" || selected.kind === "angle") {
    focusNodes.add(selected.id);
    focusHouseNum = selected.house;
  } else if (selected.kind === "house") {
    focusHouseNum = selected.num;
    for (const occ of selected.occupants) focusNodes.add(occ);
    focusNodes.add(selected.ruler);
  } else if (selected.kind === "pattern") {
    for (const n of selected.nodes) focusNodes.add(n);
  }

  let zodiacSvg = "";
  for (let s = 0; s < 12; s++) {
    const startLon = s * 30;
    const endLon = (s + 1) * 30;
    const sign = SIGNS[s];
    const colorVar = ELEMENT_COLOR_VAR[sign.el];
    const path = wedgePath(cx, cy, 250, 294, startLon, endLon, asc);
    const glyphPt = polar(cx, cy, 279, startLon + 15, asc);
    const abbrPt = polar(cx, cy, 261, startLon + 15, asc);
    zodiacSvg += `
      <g class="wheel-sign"
        data-tip-title="${escAttr(`${sign.glyph} ${sign.name} (${sign.mod} ${sign.el})`)}"
        data-tip-meaning="${escAttr(sign.signHint)}"
        data-tip-placement="${escAttr(`${startLon}\u00B0 to ${endLon}\u00B0 of the tropical zodiac`)}"
        data-tip-hint="Click any house slice or planet inside this sign">
        <path d="${path}" fill="color-mix(in srgb, var(${colorVar}) 14%, var(--surface))" stroke="var(--border)" stroke-width="1" />
        <text x="${glyphPt.x.toFixed(1)}" y="${glyphPt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central"
          fill="var(${colorVar})" font-size="15" font-weight="600">${sign.glyph}</text>
        <text x="${abbrPt.x.toFixed(1)}" y="${abbrPt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central"
          fill="var(--ink-muted)" font-size="8.5" font-weight="700" letter-spacing="0.5">${sign.abbr}</text>
      </g>
    `;
  }

  let ticksSvg = "";
  for (let d = 0; d < 360; d += 5) {
    const r1 = d % 30 === 0 ? 236 : d % 10 === 0 ? 242 : 246;
    const p1 = polar(cx, cy, r1, d, asc);
    const p2 = polar(cx, cy, 250, d, asc);
    ticksSvg += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="var(--ink-muted)" stroke-opacity="${d % 30 === 0 ? 0.65 : 0.32}" stroke-width="${d % 30 === 0 ? 1.3 : 0.8}" />`;
  }

  let housesSvg = "";
  for (let i = 0; i < 12; i++) {
    const h = profile.houses[i];
    const startLon = cusps[i];
    const endLon = cusps[(i + 1) % 12];
    const span = normalizeDeg(endLon - startLon);
    const midLon = normalizeDeg(startLon + span / 2);
    const isSelectedHouse = focusHouseNum === h.num;
    const hasOcc = h.occupants.length > 0;
    const fillCol = isSelectedHouse
      ? "color-mix(in srgb, var(--accent) 20%, var(--surface))"
      : hasOcc
        ? "color-mix(in srgb, var(--accent) 6%, var(--surface))"
        : "var(--surface)";
    const strokeCol = isSelectedHouse ? "var(--accent)" : "var(--border)";
    const strokeW = isSelectedHouse ? "1.9" : "1";
    const path = wedgePath(cx, cy, 126, 236, startLon, endLon, asc);
    const numPt = polar(cx, cy, 141, midLon, asc);
    const isAngular = [1, 4, 7, 10].includes(h.num);
    const cuspOut = polar(cx, cy, 250, startLon, asc);
    const cuspIn = polar(cx, cy, 126, startLon, asc);
    const occNames = h.occupants.length
      ? "Holds " + h.occupants.map(oid => profile.items[oid].name).join(", ")
      : "Unoccupied (flows via " + profile.items[h.ruler].name + ")";

    housesSvg += `
      <g class="wheel-wedge" data-action="select-item" data-id="${h.id}"
        data-tip-title="${escAttr(`${h.name} \u00B7 ${h.shortLabel}`)}"
        data-tip-meaning="${escAttr(h.arena)}"
        data-tip-placement="${escAttr(`${h.cuspSign} \u00B7 ${occNames}`)}"
        data-tip-hint="Click to read the full ${escAttr(h.name)} guide">
        <path d="${path}" fill="${fillCol}" stroke="${strokeCol}" stroke-width="${strokeW}" />
        <line x1="${cuspIn.x.toFixed(1)}" y1="${cuspIn.y.toFixed(1)}" x2="${cuspOut.x.toFixed(1)}" y2="${cuspOut.y.toFixed(1)}"
          stroke="${isAngular ? "var(--ink)" : "var(--border-strong)"}" stroke-width="${isAngular ? 1.8 : 1}" stroke-opacity="${isAngular ? 0.72 : 0.75}" />
        <text x="${numPt.x.toFixed(1)}" y="${numPt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central"
          fill="${isSelectedHouse ? "var(--accent)" : "var(--ink-muted)"}" font-size="11.5" font-weight="${isSelectedHouse ? "700" : "600"}">${h.num}</text>
      </g>
    `;
  }

  let aspectsSvg = "";
  if (state.aspectFilter !== "hide") {
    for (const asp of allAspects) {
      const meta = ASPECT_META[asp.type];
      const touchesSelected = focusNodes.has(asp.a) || focusNodes.has(asp.b);
      const bothInPattern = selected.kind === "pattern" && focusNodes.has(asp.a) && focusNodes.has(asp.b);
      const inTightSig = asp.orb <= 4.5;
      if (state.aspectFilter === "patterns" && !inTightSig && !touchesSelected) continue;
      if (state.aspectFilter === "selected" && !touchesSelected) continue;

      const itemA = profile.items[asp.a];
      const itemB = profile.items[asp.b];
      const pa = polar(cx, cy, 122, itemA.lon, asc);
      const pb = polar(cx, cy, 122, itemB.lon, asc);
      let opacity = 0.38;
      let width = 1.2;
      if (selected.kind === "pattern") {
        opacity = bothInPattern ? 0.95 : 0.14;
        width = bothInPattern ? 2.4 : 0.9;
      } else if (focusNodes.size > 0) {
        opacity = touchesSelected ? 0.94 : 0.16;
        width = touchesSelected ? 2.1 : 0.9;
      }
      const nextTarget = selected.id === asp.a ? asp.b : asp.a;
      aspectsSvg += `
        <g class="wheel-aspect-hit" data-action="select-item" data-id="${nextTarget}"
          data-tip-title="${escAttr(`${itemA.glyph} ${itemA.name} ${asp.type} ${itemB.glyph} ${itemB.name}`)}"
          data-tip-meaning="${escAttr(meta.plainHint)}"
          data-tip-placement="${escAttr(`Orb: ${asp.orbText} \u00B7 ${meta.friendlyTag}`)}"
          data-tip-hint="Click to jump to ${escAttr(profile.items[nextTarget].name)}">
          <line x1="${pa.x.toFixed(1)}" y1="${pa.y.toFixed(1)}" x2="${pb.x.toFixed(1)}" y2="${pb.y.toFixed(1)}"
            stroke="var(${meta.colorVar})" stroke-opacity="${opacity}" stroke-width="${width}" ${meta.dash ? `stroke-dasharray="${meta.dash}"` : ""} />
          <line x1="${pa.x.toFixed(1)}" y1="${pa.y.toFixed(1)}" x2="${pb.x.toFixed(1)}" y2="${pb.y.toFixed(1)}"
            stroke="transparent" stroke-width="11" />
        </g>
      `;
    }
  }

  const planetList = PLANET_IDS.map(k => profile.items[k]);
  const dispMap = computeDisplayPositions(planetList);
  let planetsSvg = "";
  for (const pItem of planetList) {
    const dInfo = dispMap[pItem.id];
    const trueRim = polar(cx, cy, 236, pItem.lon, asc);
    const innerTick = polar(cx, cy, 126, pItem.lon, asc);
    const nodePt = polar(cx, cy, dInfo.trackR, dInfo.dispLon, asc);
    const isFocused = focusNodes.has(pItem.id);
    const isDirectlySelected = selected.id === pItem.id;
    const nodeBg = isDirectlySelected
      ? "var(--accent)"
      : isFocused
        ? "color-mix(in srgb, var(--accent) 26%, var(--surface))"
        : "var(--surface)";
    const nodeStroke = isDirectlySelected || isFocused ? "var(--accent)" : "var(--border-strong)";
    const glyphColor = isDirectlySelected ? "var(--accent-ink)" : "var(--ink)";
    const tipTitle = `${pItem.glyph} ${pItem.name}${pItem.rx ? " (Retrograde)" : ""} \u00B7 ${pItem.shortRole}`;

    planetsSvg += `
      <g class="wheel-node" data-action="select-item" data-id="${pItem.id}"
        data-tip-title="${escAttr(tipTitle)}"
        data-tip-meaning="${escAttr(pItem.roleHint)}"
        data-tip-placement="${escAttr(`${pItem.signLabel} \u00B7 ${pItem.house}H`)}"
        data-tip-hint="Click to open full reading">
        <line x1="${trueRim.x.toFixed(1)}" y1="${trueRim.y.toFixed(1)}" x2="${nodePt.x.toFixed(1)}" y2="${nodePt.y.toFixed(1)}"
          stroke="${isDirectlySelected ? "var(--accent)" : "var(--ink-muted)"}" stroke-opacity="${isDirectlySelected ? 0.92 : 0.48}" stroke-width="1.1" stroke-dasharray="2,2" />
        <circle cx="${trueRim.x.toFixed(1)}" cy="${trueRim.y.toFixed(1)}" r="2.8" fill="var(--accent)" />
        <circle cx="${innerTick.x.toFixed(1)}" cy="${innerTick.y.toFixed(1)}" r="2" fill="var(--ink-muted)" fill-opacity="0.45" />
        ${isDirectlySelected ? `<circle cx="${nodePt.x.toFixed(1)}" cy="${nodePt.y.toFixed(1)}" r="21" fill="none" stroke="var(--accent)" stroke-opacity="0.45" stroke-width="2" />` : ""}
        <circle cx="${nodePt.x.toFixed(1)}" cy="${nodePt.y.toFixed(1)}" r="22" fill="transparent" />
        <circle cx="${nodePt.x.toFixed(1)}" cy="${nodePt.y.toFixed(1)}" r="${isDirectlySelected ? 16 : 14}"
          fill="${nodeBg}" stroke="${nodeStroke}" stroke-width="${isDirectlySelected ? 2.2 : 1.4}" />
        <text x="${nodePt.x.toFixed(1)}" y="${nodePt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central"
          fill="${glyphColor}" font-size="14.5" font-weight="600">${pItem.glyph}</text>
        ${pItem.rx ? `<text x="${(nodePt.x + 11).toFixed(1)}" y="${(nodePt.y - 11).toFixed(1)}" fill="var(--fire)" font-size="9.5" font-weight="700">Rx</text>` : ""}
      </g>
    `;
  }

  let anglesSvg = "";
  if (!profile.timeUnknown) {
    const ascItem = profile.items.asc;
    const mcItem = profile.items.mc;
    const dscLon = normalizeDeg(ascItem.lon + 180);
    const icLon = normalizeDeg(mcItem.lon + 180);
    const angles = [
      { target: "asc", label: "ASC", lon: ascItem.lon, title: `Ascendant (Rising) \u00B7 ${ascItem.signLabel}`, meaning: ascItem.roleHint, placement: "1st House Horizon" },
      { target: "house-7", label: "DSC", lon: dscLon, title: `Descendant \u00B7 ${formatLon(dscLon)}`, meaning: "The partnership horizon across from your Rising sign.", placement: "7th House Horizon" },
      { target: "mc", label: "MC", lon: mcItem.lon, title: `Midheaven (MC) \u00B7 ${mcItem.signLabel}`, meaning: mcItem.roleHint, placement: "Meridian Peak" },
      { target: "house-4", label: "IC", lon: icLon, title: `Imum Coeli (IC) \u00B7 ${formatLon(icLon)}`, meaning: "Home roots, private sanctuary, and personal foundation.", placement: "4th House Anchor" }
    ];
    for (const ang of angles) {
      const pt = polar(cx, cy, 310, ang.lon, asc);
      const rimPt = polar(cx, cy, 294, ang.lon, asc);
      const isSel = selected.id === ang.target;
      anglesSvg += `
        <g class="wheel-node" data-action="select-item" data-id="${ang.target}"
          data-tip-title="${escAttr(ang.title)}"
          data-tip-meaning="${escAttr(ang.meaning)}"
          data-tip-placement="${escAttr(ang.placement)}"
          data-tip-hint="Click to inspect">
          <line x1="${rimPt.x.toFixed(1)}" y1="${rimPt.y.toFixed(1)}" x2="${pt.x.toFixed(1)}" y2="${pt.y.toFixed(1)}" stroke="var(--ink)" stroke-width="1.5" stroke-opacity="0.7" />
          <rect x="${(pt.x - 18).toFixed(1)}" y="${(pt.y - 10).toFixed(1)}" width="36" height="20" rx="6"
            fill="${isSel ? "var(--accent)" : "var(--surface-soft)"}" stroke="${isSel ? "var(--accent)" : "var(--border-strong)"}" stroke-width="1.1" />
          <text x="${pt.x.toFixed(1)}" y="${pt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central"
            fill="${isSel ? "var(--accent-ink)" : "var(--ink)"}" font-size="10.5" font-weight="700">${ang.label}</text>
        </g>
      `;
    }
  }

  return `
    <svg viewBox="0 0 650 650" class="wheel-svg" role="img" aria-label="${escAttr(profile.name)} Natal Chart Wheel">
      <circle cx="${cx}" cy="${cy}" r="294" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2" />
      ${zodiacSvg}
      ${ticksSvg}
      ${housesSvg}
      <circle cx="${cx}" cy="${cy}" r="126" fill="var(--bg)" stroke="var(--border-strong)" stroke-width="1.2" />
      ${aspectsSvg}
      ${planetsSvg}
      ${anglesSvg}
    </svg>
  `;
}

function renderInspector(profile, selected) {
  const other = getOtherProfile();
  const selfName = profile.name;
  const partnerName = other ? other.name : "";
  const interp = txt => escHtml(interpolateNames(txt, selfName, partnerName));

  const itemAspects = selected.kind === "planet"
    ? profile.aspects.filter(a => a.a === selected.id || a.b === selected.id)
    : [];

  let kickerText = "";
  let whatItMeans = "";
  let metaChips = "";
  if (selected.kind === "planet" || selected.kind === "angle") {
    const houseObj = profile.houses.find(h => h.num === selected.house) || profile.houses[0];
    kickerText = `${escHtml(selfName)}'s Chart \u00B7 ${selected.kind === "angle" ? "Meridian Angle" : "Planet"} \u00B7 ${escHtml(selected.shortRole)}`;
    whatItMeans = escHtml(selected.roleHint);
    metaChips = `
      <span class="almanac-soft mini-pill" style="border-radius:9999px;">${escHtml(selected.signLabel)}</span>
      <button type="button" data-action="select-item" data-id="${houseObj.id}" class="almanac-pill mini-pill">
        ${escHtml(houseObj.name)}: ${escHtml(houseObj.shortLabel)}
      </button>
      <span class="almanac-soft mini-pill" style="border-radius:9999px;color:var(--ink-muted);">${escHtml(selected.element)} \u00B7 ${escHtml(selected.modality)}</span>
      ${selected.rx ? `<span class="mini-pill" style="border-radius:9999px;color:var(--fire);border:1px solid var(--fire);">Retrograde</span>` : ""}
    `;
  } else if (selected.kind === "house") {
    const rulerItem = profile.items[selected.ruler];
    kickerText = `${escHtml(selfName)}'s Chart \u00B7 ${escHtml(selected.name)} \u00B7 ${escHtml(selected.shortLabel)}`;
    whatItMeans = escHtml(selected.arena);
    const occHtml = selected.occupants.length
      ? selected.occupants.map(oid => {
          const o = profile.items[oid];
          return `<button type="button" data-action="select-item" data-id="${o.id}" class="almanac-pill-active mini-pill">${o.glyph} ${escHtml(o.name)}</button>`;
        }).join("")
      : `<span class="almanac-soft mini-pill" style="border-radius:9999px;color:var(--ink-muted);">Open house (routed via ${escHtml(rulerItem.name)})</span>`;
    metaChips = `
      <span class="almanac-soft mini-pill" style="border-radius:9999px;">Cusp: ${escHtml(selected.cuspSign)}</span>
      <button type="button" data-action="select-item" data-id="${rulerItem.id}" class="almanac-pill mini-pill">
        Ruled by ${rulerItem.glyph} ${escHtml(rulerItem.name)} (${rulerItem.house}H)
      </button>
      ${occHtml}
    `;
  } else if (selected.kind === "pattern") {
    kickerText = `${escHtml(selfName)}'s Chart \u00B7 Signature Geometry`;
    whatItMeans = escHtml(selected.roleHint);
    const nodeBtns = selected.nodes.map(nid => {
      const n = profile.items[nid];
      return `<button type="button" data-action="select-item" data-id="${n.id}" class="almanac-pill mini-pill">${n.glyph} ${escHtml(n.name)}</button>`;
    }).join("");
    metaChips = `
      <span class="almanac-soft mini-pill" style="border-radius:9999px;">${escHtml(selected.subtitle)}</span>
      <div class="flex-wrap-gap" style="width:100%;">${nodeBtns}</div>
    `;
  }

  const headerTitle = selected.kind === "house"
    ? `${selected.name}: ${selected.title}`
    : `${selected.glyph || ""} ${selected.name}`;

  const aspectsHtml = itemAspects.length
    ? `<div class="stack-sm" style="padding-top:6px;">
        <h3 class="editorial-serif" style="margin:0;font-size:1.05rem;">Chart Connections (Aspects)</h3>
        <div class="cards-grid-2">
          ${itemAspects.map(asp => {
            const targetId = asp.a === selected.id ? asp.b : asp.a;
            const targetObj = profile.items[targetId];
            const meta = ASPECT_META[asp.type];
            return `
              <button type="button" data-action="select-item" data-id="${targetObj.id}"
                class="almanac-pill btn-rect" style="text-align:left;padding:12px;">
                <div class="flex-between">
                  <span style="font-size:0.8rem;font-weight:600;">${escHtml(asp.type)}: ${targetObj.glyph} ${escHtml(targetObj.name)}</span>
                  <span style="font-size:0.78rem;font-weight:600;color:var(${meta.colorVar});">${escHtml(meta.friendlyTag)} (${escHtml(asp.orbText)})</span>
                </div>
                <div style="font-size:0.76rem;color:var(--ink-muted);margin-top:4px;">${escHtml(targetObj.signLabel)} \u00B7 ${targetObj.house}th House</div>
              </button>
            `;
          }).join("")}
        </div>
      </div>`
    : "";

  // Partner Mirror block ONLY renders in Couple Mode!
  let partnerMirrorHtml = "";
  if (state.mode === "couple" && other && selected.partnerMirror) {
    const otherSlot = state.activeSlot === "a" ? "b" : "a";
    const mirrorTargetId = selected.kind === "pattern" && !other.patterns.some(p => p.id === selected.id)
      ? (other.patterns[0]?.id || "sun")
      : selected.id;
    const mirrorLabel = selected.kind === "pattern"
      ? `${other.name}'s Key Pattern`
      : `${other.name}'s ${selected.name}`;

    partnerMirrorHtml = `
      <section class="partner-mirror-box stack-sm">
        <div class="flex-between">
          <h3 class="editorial-serif" style="margin:0;font-size:1.05rem;">How ${escHtml(selfName)} &amp; ${escHtml(other.name)} Connect Here</h3>
          <button type="button" data-action="switch-to-item" data-slot="${otherSlot}" data-id="${mirrorTargetId}"
            style="background:none;border:none;color:var(--accent);font-size:0.8rem;font-weight:700;cursor:pointer;">
            Switch to ${escHtml(mirrorLabel)} &rarr;
          </button>
        </div>
        <div class="reading-prose"><p>${interp(selected.partnerMirror)}</p></div>
      </section>
    `;
  }

  const topSwitchBtn = state.mode === "couple" && other
    ? (() => {
        const otherSlot = state.activeSlot === "a" ? "b" : "a";
        const mirrorTargetId = selected.kind === "pattern" ? (other.patterns[0]?.id || "sun") : selected.id;
        const mirrorLabel = selected.kind === "pattern" ? `${other.name}'s Pattern` : `${other.name}'s ${selected.name}`;
        return `<button type="button" data-action="switch-to-item" data-slot="${otherSlot}" data-id="${mirrorTargetId}" class="almanac-pill ctrl-btn">See ${escHtml(mirrorLabel)} &rarr;</button>`;
      })()
    : "";

  const mbtiTitle = profile.mbti ? `How Your Mind Works (${profile.mbti})` : "Cognitive Lens (Myers-Briggs)";
  const ennTitle = profile.ennCore
    ? `Core Drive & Instincts (Enneagram ${profile.ennWing || `Type ${profile.ennCore}`}${profile.instinct ? ` ${profile.instinct}` : ""})`
    : "Core Motivation (Enneagram)";

  return `
    <article id="inspectorCard" class="almanac-card pad-card stack-lg">
      <div class="divider-bottom stack-md">
        <div class="flex-between" style="align-items:flex-start;">
          <div>
            <div style="font-size:0.78rem;font-weight:600;color:var(--accent);">${kickerText}</div>
            <h2 class="editorial-serif" style="margin:4px 0 0;font-size:1.65rem;">${escHtml(headerTitle)}</h2>
          </div>
          ${topSwitchBtn}
        </div>
        <p style="margin:0;font-size:1rem;font-weight:600;">${interp(selected.summary || selected.arena)}</p>
        <div class="callout-bar"><strong style="color:var(--ink);">What this covers:</strong> ${whatItMeans}</div>
        <div class="flex-wrap-gap">${metaChips}</div>
      </div>

      <section class="stack-sm">
        <h3 class="editorial-serif" style="margin:0;font-size:1.15rem;">How It Shows Up in Real Life</h3>
        <div class="reading-prose">
          ${(selected.astro || []).map(para => `<p>${interp(para)}</p>`).join("")}
        </div>
      </section>

      <section class="almanac-soft pad-card stack-sm">
        <h3 class="editorial-serif" style="margin:0;font-size:1.02rem;color:var(--air);">${escHtml(mbtiTitle)}</h3>
        <div class="reading-prose">
          ${(selected.mbti || []).map(para => `<p>${interp(para)}</p>`).join("")}
        </div>
      </section>

      <section class="almanac-soft pad-card stack-sm">
        <h3 class="editorial-serif" style="margin:0;font-size:1.02rem;color:var(--fire);">${escHtml(ennTitle)}</h3>
        <div class="reading-prose">
          ${(selected.enneagram || []).map(para => `<p>${interp(para)}</p>`).join("")}
        </div>
      </section>

      ${aspectsHtml}
      ${partnerMirrorHtml}
    </article>
  `;
}

function renderWheelTab(profile) {
  const selected = resolveSelectedItem(profile, state.selectedId);
  const aspectBtns = [
    { id: "patterns", label: "Key Lines" },
    { id: "all", label: "All Lines" },
    { id: "selected", label: "Selected" },
    { id: "hide", label: "Hide" }
  ];
  const planetPickerIds = profile.timeUnknown ? PLANET_IDS : [...PLANET_IDS, "asc", "mc"];

  let pickerBody = "";
  if (state.pickerGroup === "planets") {
    pickerBody = `
      <div class="planet-picker-grid">
        ${planetPickerIds.map(pid => {
          const obj = profile.items[pid];
          const active = selected.id === pid;
          const shortName = pid === "asc" ? "Rising" : pid === "mc" ? "Midheaven" : obj.name;
          return `
            <button type="button" data-action="select-item" data-id="${pid}"
              class="btn-rect ${active ? "almanac-pill-active" : "almanac-pill"}"
              style="min-height:40px;padding:6px 10px;text-align:left;font-size:0.78rem;font-weight:600;display:flex;align-items:center;gap:6px;">
              <span>${obj.glyph}</span>
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(shortName)}${obj.rx ? " Rx" : ""}</span>
            </button>
          `;
        }).join("")}
      </div>
    `;
  } else if (state.pickerGroup === "houses") {
    pickerBody = `
      <div class="picker-grid-3">
        ${profile.houses.map(h => {
          const active = selected.id === h.id;
          return `
            <button type="button" data-action="select-item" data-id="${h.id}"
              class="btn-rect ${active ? "almanac-pill-active" : "almanac-pill"}"
              style="min-height:42px;padding:6px 9px;text-align:left;font-size:0.76rem;">
              <div style="font-weight:700;">${h.num}H \u00B7 ${escHtml(h.shortLabel)}</div>
              <div style="font-size:0.68rem;opacity:0.82;">${h.occupants.length ? `${h.occupants.length} body${h.occupants.length > 1 ? "s" : ""}` : "Open"}</div>
            </button>
          `;
        }).join("")}
      </div>
    `;
  } else {
    pickerBody = `
      <div class="stack-sm">
        ${profile.patterns.map(pat => {
          const active = selected.id === pat.id;
          return `
            <button type="button" data-action="select-item" data-id="${pat.id}"
              class="btn-rect ${active ? "almanac-pill-active" : "almanac-pill"}"
              style="width:100%;min-height:44px;padding:8px 12px;text-align:left;font-size:0.78rem;">
              <div style="font-weight:700;">${pat.glyph} ${escHtml(pat.name)}</div>
              <div style="font-size:0.7rem;opacity:0.84;margin-top:2px;">${escHtml(pat.shortRole)}</div>
            </button>
          `;
        }).join("")}
      </div>
    `;
  }

  const keyDrawer = state.showKey
    ? `<div class="almanac-soft pad-card stack-md" style="font-size:0.76rem;">
        <div>
          <div style="font-weight:700;margin-bottom:6px;">Planet Symbols</div>
          <div class="cards-grid-2" style="gap:4px 12px;color:var(--ink-muted);">
            <span>\u2609 Sun \u00B7 Core Self</span><span>\u263D Moon \u00B7 Inner World</span>
            <span>\u263F Mercury \u00B7 Thinking</span><span>\u2640 Venus \u00B7 Love &amp; Taste</span>
            <span>\u2642 Mars \u00B7 Drive &amp; Grit</span><span>\u2643 Jupiter \u00B7 Mastery</span>
            <span>\u2644 Saturn \u00B7 Standards</span><span>\u2645 Uranus \u00B7 Originality</span>
            <span>\u2646 Neptune \u00B7 Vision</span><span>\u2647 Pluto \u00B7 Depth &amp; Power</span>
            <span>\u26B7 Chiron \u00B7 Sensitivity</span><span>Rx \u00B7 Retrograde (inward)</span>
          </div>
        </div>
        <div>
          <div style="font-weight:700;margin-bottom:6px;">Elements &amp; Aspect Chords</div>
          <div class="flex-wrap-gap" style="margin-bottom:6px;">
            <span style="color:var(--fire);">\u25CF Fire</span>
            <span style="color:var(--earth);">\u25CF Earth</span>
            <span style="color:var(--air);">\u25CF Air</span>
            <span style="color:var(--water);">\u25CF Water</span>
          </div>
          <div class="flex-wrap-gap" style="color:var(--ink-muted);">
            <span style="color:var(--aspect-trine);">Green: Trine (120\u00B0)</span>
            <span style="color:var(--aspect-opp);">Coral: Opposition (180\u00B0)</span>
            <span style="color:var(--aspect-sq);">Amber: Square (90\u00B0)</span>
            <span style="color:var(--aspect-sex);">Blue: Sextile (60\u00B0)</span>
          </div>
        </div>
      </div>`
    : "";

  return `
    <div class="wheel-layout">
      <div id="wheelColumn" class="sticky-col almanac-card pad-card stack-md">
        <div class="flex-between">
          <div>
            <div class="editorial-serif" style="font-size:1.05rem;font-weight:600;">${escHtml(profile.name)}'s Natal Wheel</div>
            <div style="font-size:0.75rem;color:var(--ink-muted);">Hover any symbol to decode, click to read</div>
          </div>
          <div class="flex-wrap-gap" style="gap:4px;">
            ${aspectBtns.map(b => `
              <button type="button" data-action="aspect-filter" data-filter="${b.id}"
                class="${state.aspectFilter === b.id ? "almanac-pill-active" : "almanac-pill"}"
                style="min-height:29px;padding:4px 10px;font-size:0.74rem;font-weight:600;">
                ${b.label}
              </button>
            `).join("")}
          </div>
        </div>

        <div id="wheelStage" style="position:relative;">
          ${renderNatalWheelSVG(profile)}
          <div id="wheelTooltip" class="wheel-tooltip" aria-hidden="true"></div>
        </div>

        <div class="almanac-soft mobile-only-banner">
          <div style="min-width:0;">
            <div style="font-size:0.78rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              Selected: ${escHtml((selected.glyph ? selected.glyph + " " : "") + selected.name)}
            </div>
            <div style="font-size:0.74rem;color:var(--ink-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              ${escHtml(interpolateNames(selected.summary || selected.arena, profile.name, getOtherProfile()?.name || ""))}
            </div>
          </div>
          <button type="button" data-action="scroll-reading" class="almanac-pill-active ctrl-btn">Read &darr;</button>
        </div>

        <div class="stack-sm">
          <button type="button" data-action="toggle-key" class="almanac-pill btn-rect flex-between"
            style="width:100%;min-height:36px;padding:6px 12px;font-size:0.78rem;font-weight:600;">
            <span>Symbol &amp; Line Decoder Key</span>
            <span>${state.showKey ? "Hide \u25B4" : "Show \u25BE"}</span>
          </button>
          ${keyDrawer}
        </div>

        <div class="divider-top stack-sm">
          <div class="picker-grid-3">
            <button type="button" data-action="picker-group" data-group="planets"
              class="btn-rect ${state.pickerGroup === "planets" ? "almanac-pill-active" : "almanac-pill"}"
              style="min-height:36px;font-size:0.76rem;font-weight:700;">Planets (${planetPickerIds.length})</button>
            <button type="button" data-action="picker-group" data-group="houses"
              class="btn-rect ${state.pickerGroup === "houses" ? "almanac-pill-active" : "almanac-pill"}"
              style="min-height:36px;font-size:0.76rem;font-weight:700;">Houses (12)</button>
            <button type="button" data-action="picker-group" data-group="patterns"
              class="btn-rect ${state.pickerGroup === "patterns" ? "almanac-pill-active" : "almanac-pill"}"
              style="min-height:36px;font-size:0.76rem;font-weight:700;">Patterns (${profile.patterns.length})</button>
          </div>
          ${pickerBody}
        </div>
      </div>

      <div>${renderInspector(profile, selected)}</div>
    </div>
  `;
}

function renderHousesTab(profile) {
  const other = getOtherProfile();
  const interp = txt => escHtml(interpolateNames(txt, profile.name, other?.name || ""));
  const occupiedCount = profile.houses.filter(h => h.occupants.length > 0).length;

  return `
    <div class="almanac-card pad-card stack-lg">
      <div class="divider-bottom flex-between">
        <div>
          <h2 class="editorial-serif" style="margin:0;font-size:1.5rem;">${escHtml(profile.name)}'s 12 Life Arenas (Houses)</h2>
          <p class="subtitle-muted">Click any house, ruling sign, or planet to inspect it on the natal wheel.</p>
        </div>
        <span class="status-chip">${occupiedCount} occupied \u00B7 ${12 - occupiedCount} open \u00B7 ${escHtml(profile.effectiveHouseSystem)}</span>
      </div>

      <div class="cards-grid-2">
        ${profile.houses.map(h => {
          const rulerObj = profile.items[h.ruler];
          const occPills = h.occupants.length
            ? h.occupants.map(oid => {
                const o = profile.items[oid];
                return `<button type="button" data-action="inspect-item" data-id="${o.id}" class="almanac-pill-active mini-pill">${o.glyph} ${escHtml(o.name)}</button>`;
              }).join("")
            : `<span style="font-size:0.76rem;color:var(--ink-muted);">Open house (routed via ${escHtml(rulerObj.name)})</span>`;
          return `
            <div class="almanac-soft pad-card stack-md" style="display:flex;flex-direction:column;justify-content:space-between;">
              <div class="stack-sm">
                <div class="flex-between" style="align-items:flex-start;">
                  <button type="button" data-action="inspect-item" data-id="${h.id}"
                    style="background:none;border:none;padding:0;text-align:left;cursor:pointer;color:inherit;">
                    <div style="font-size:0.76rem;font-weight:700;color:var(--accent);">${escHtml(h.name)} \u00B7 ${escHtml(h.cuspSign)}</div>
                    <div class="editorial-serif" style="font-size:1.05rem;font-weight:600;">${escHtml(h.title)}</div>
                  </button>
                  <button type="button" data-action="inspect-item" data-id="${rulerObj.id}" class="almanac-pill mini-pill">
                    Ruler: ${rulerObj.glyph} ${escHtml(rulerObj.name)}
                  </button>
                </div>
                <div class="flex-wrap-gap">${occPills}</div>
                <p style="margin:0;font-size:0.88rem;line-height:1.6;">${interp((h.astro || [])[0] || "")}</p>
                <p style="margin:0;font-size:0.79rem;line-height:1.55;color:var(--ink-muted);"><strong style="color:var(--ink);">Personality Tie-In:</strong> ${interp((h.mbti || [])[0] || "")}</p>
              </div>
              <div class="divider-top" style="display:flex;justify-content:flex-end;">
                <button type="button" data-action="inspect-item" data-id="${h.id}"
                  style="background:none;border:none;color:var(--accent);font-size:0.78rem;font-weight:700;cursor:pointer;">
                  Read Full House Guide &rarr;
                </button>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

function renderWiringTab(profile) {
  const other = getOtherProfile();
  const interp = txt => escHtml(interpolateNames(txt, profile.name, other?.name || ""));
  const cards = profile.wiringCards || [];

  return `
    <div class="stack-lg">
      <div class="almanac-card pad-card">
        <div class="flex-between">
          <div>
            <h2 class="editorial-serif" style="margin:0;font-size:1.5rem;">${escHtml(profile.name)}: How Personality &amp; Chart Align</h2>
            <p class="subtitle-muted">How cognitive preferences, Enneagram core drive, and signature chart geometry reinforce one another.</p>
          </div>
          <button type="button" data-action="open-modal" class="almanac-pill ctrl-btn">Edit Type or Birth Info</button>
        </div>
      </div>

      <div class="cards-grid-2">
        ${cards.map(c => `
          <div class="almanac-card pad-card stack-md" style="display:flex;flex-direction:column;justify-content:space-between;">
            <div class="stack-sm">
              <div class="flex-between">
                <h3 class="editorial-serif" style="margin:0;font-size:1.14rem;">${interp(c.title)}</h3>
                <span class="status-chip">${interp(c.badge)}</span>
              </div>
              <div style="font-size:0.78rem;font-weight:700;color:var(--accent);">${interp(c.astroLink)}</div>
              <div class="reading-prose"><p>${interp(c.detail)}</p></div>
            </div>
            <div class="divider-top" style="display:flex;justify-content:flex-end;">
              <button type="button" data-action="inspect-item" data-id="${escAttr(c.selectId)}" class="almanac-pill ctrl-btn">
                See on Wheel &rarr;
              </button>
            </div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function renderSynastrySVG() {
  const cx = 325;
  const cy = 325;
  const pA = state.profileA;
  const pB = state.profileB;
  const asc = pA.ascDeg;

  let zodiacSvg = "";
  for (let s = 0; s < 12; s++) {
    const startLon = s * 30;
    const endLon = (s + 1) * 30;
    const sign = SIGNS[s];
    const colorVar = ELEMENT_COLOR_VAR[sign.el];
    const path = wedgePath(cx, cy, 260, 298, startLon, endLon, asc);
    const midPt = polar(cx, cy, 282, startLon + 15, asc);
    const abbrPt = polar(cx, cy, 268, startLon + 15, asc);
    zodiacSvg += `
      <path d="${path}" fill="color-mix(in srgb, var(${colorVar}) 14%, var(--surface))" stroke="var(--border)" stroke-width="1" />
      <text x="${midPt.x.toFixed(1)}" y="${midPt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central"
        fill="var(${colorVar})" font-size="14" font-weight="600">${sign.glyph}</text>
      <text x="${abbrPt.x.toFixed(1)}" y="${abbrPt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central"
        fill="var(--ink-muted)" font-size="8" font-weight="700">${sign.abbr}</text>
    `;
  }

  const dispA = computeDisplayPositions(PLANET_IDS.map(k => pA.items[k]));
  const dispB = computeDisplayPositions(PLANET_IDS.map(k => pB.items[k]));

  let outerBSvg = "";
  let innerASvg = "";
  for (const k of PLANET_IDS) {
    const bp = pB.items[k];
    const bd = dispB[k];
    const bPt = polar(cx, cy, bd.trackR + 36, bd.dispLon, asc);
    outerBSvg += `
      <g class="wheel-node" data-action="switch-to-item" data-slot="b" data-id="${k}"
        data-tip-title="${escAttr(`${pB.name}: ${bp.glyph} ${bp.name}`)}"
        data-tip-meaning="${escAttr(bp.roleHint)}"
        data-tip-placement="${escAttr(`${bp.signLabel} \u00B7 ${bp.house}H`)}"
        data-tip-hint="Click to open ${escAttr(pB.name)}'s ${escAttr(bp.name)}">
        <circle cx="${bPt.x.toFixed(1)}" cy="${bPt.y.toFixed(1)}" r="19" fill="transparent" />
        <circle cx="${bPt.x.toFixed(1)}" cy="${bPt.y.toFixed(1)}" r="13" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.6" />
        <text x="${bPt.x.toFixed(1)}" y="${bPt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="var(--ink)" font-size="12.5" font-weight="600">${bp.glyph}</text>
      </g>
    `;

    const ap = pA.items[k];
    const ad = dispA[k];
    const aPt = polar(cx, cy, ad.trackR - 18, ad.dispLon, asc);
    innerASvg += `
      <g class="wheel-node" data-action="switch-to-item" data-slot="a" data-id="${k}"
        data-tip-title="${escAttr(`${pA.name}: ${ap.glyph} ${ap.name}`)}"
        data-tip-meaning="${escAttr(ap.roleHint)}"
        data-tip-placement="${escAttr(`${ap.signLabel} \u00B7 ${ap.house}H`)}"
        data-tip-hint="Click to open ${escAttr(pA.name)}'s ${escAttr(ap.name)}">
        <circle cx="${aPt.x.toFixed(1)}" cy="${aPt.y.toFixed(1)}" r="19" fill="transparent" />
        <circle cx="${aPt.x.toFixed(1)}" cy="${aPt.y.toFixed(1)}" r="13" fill="var(--surface)" stroke="var(--air)" stroke-width="1.6" />
        <text x="${aPt.x.toFixed(1)}" y="${aPt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="var(--ink)" font-size="12.5" font-weight="600">${ap.glyph}</text>
      </g>
    `;
  }

  let chordsSvg = "";
  for (const chord of state.synastry?.wheelChords || []) {
    const ptA = polar(cx, cy, 134, pA.items[chord.a].lon, asc);
    const ptB = polar(cx, cy, 134, pB.items[chord.b].lon, asc);
    const active = state.synastryId === chord.id;
    const chordTitle = interpolateNames(chord.label, pA.name, pB.name);
    chordsSvg += `
      <g class="wheel-aspect-hit" data-action="select-synastry" data-id="${chord.id}"
        data-tip-title="${escAttr(chordTitle)}"
        data-tip-meaning="Cross-chart aspect connecting inner and outer rings."
        data-tip-placement="Click to highlight this shared theme"
        data-tip-hint="Updates the relationship card beside the wheel">
        <line x1="${ptA.x.toFixed(1)}" y1="${ptA.y.toFixed(1)}" x2="${ptB.x.toFixed(1)}" y2="${ptB.y.toFixed(1)}"
          stroke="var(${chord.col})" stroke-opacity="${active ? 0.96 : 0.30}" stroke-width="${active ? 2.5 : 1.1}" />
        <line x1="${ptA.x.toFixed(1)}" y1="${ptA.y.toFixed(1)}" x2="${ptB.x.toFixed(1)}" y2="${ptB.y.toFixed(1)}"
          stroke="transparent" stroke-width="11" />
      </g>
    `;
  }

  return `
    <svg viewBox="0 0 650 650" class="wheel-svg" role="img" aria-label="Synastry Bi-Wheel">
      <circle cx="${cx}" cy="${cy}" r="298" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2" />
      ${zodiacSvg}
      <circle cx="${cx}" cy="${cy}" r="260" fill="var(--bg)" stroke="var(--border)" stroke-width="1" />
      <circle cx="${cx}" cy="${cy}" r="204" fill="none" stroke="var(--border-strong)" stroke-dasharray="3,3" stroke-width="1" />
      <circle cx="${cx}" cy="${cy}" r="136" fill="var(--surface)" stroke="var(--border-strong)" stroke-width="1.2" />
      ${chordsSvg}
      ${outerBSvg}
      ${innerASvg}
    </svg>
  `;
}

function renderSynastryTab() {
  const pA = state.profileA;
  const pB = state.profileB;
  const links = state.synastry?.synastryLinks || [];
  if (!pB || !links.length) {
    return `<div class="almanac-card pad-card">Add a second chart in Settings to compare two charts together.</div>`;
  }
  const activeSyn = links.find(s => s.id === state.synastryId) || links[0];
  const interp = txt => escHtml(interpolateNames(txt, pA.name, pB.name));

  return `
    <div class="wheel-layout">
      <div class="sticky-col almanac-card pad-card stack-md">
        <div class="flex-between">
          <span class="editorial-serif" style="font-size:1.05rem;font-weight:600;">Two Charts Together</span>
          <div class="flex-wrap-gap" style="font-size:0.75rem;color:var(--ink-muted);">
            <span><span style="display:inline-block;width:9px;height:9px;border-radius:9999px;border:2px solid var(--air);margin-right:4px;"></span>Inner: ${escHtml(pA.name)}</span>
            <span><span style="display:inline-block;width:9px;height:9px;border-radius:9999px;border:2px solid var(--accent);margin-right:4px;"></span>Outer: ${escHtml(pB.name)}</span>
          </div>
        </div>
        <div id="wheelStage" style="position:relative;">
          ${renderSynastrySVG()}
          <div id="wheelTooltip" class="wheel-tooltip" aria-hidden="true"></div>
        </div>
        <p style="margin:0;font-size:0.75rem;text-align:center;color:var(--ink-muted);">Hover any planet or chord to inspect, or click to jump straight to that placement.</p>
      </div>

      <div class="stack-md">
        <div class="almanac-card pad-card stack-md">
          <div>
            <div style="font-size:0.76rem;font-weight:700;color:var(--accent);">Shared Dynamics &amp; Interlock</div>
            <h2 class="editorial-serif" style="margin:4px 0 0;font-size:1.45rem;">
              ${escHtml(pA.name)} (${escHtml(pA.shortBadge)}) &amp; ${escHtml(pB.name)} (${escHtml(pB.shortBadge)})
            </h2>
          </div>

          <div class="flex-wrap-gap">
            ${links.map(s => `
              <button type="button" data-action="select-synastry" data-id="${s.id}"
                class="${activeSyn.id === s.id ? "almanac-pill-active" : "almanac-pill"} mini-pill">
                ${interp(s.tag)}
              </button>
            `).join("")}
          </div>

          <div class="almanac-soft pad-card stack-md">
            <div class="flex-between">
              <h3 class="editorial-serif" style="margin:0;font-size:1.15rem;">${interp(activeSyn.title)}</h3>
              <span class="badge-chip">Orb: ${escHtml(activeSyn.orb)}</span>
            </div>
            <div class="reading-prose"><p>${interp(activeSyn.body)}</p></div>
            <div class="flex-wrap-gap">
              <button type="button" data-action="switch-to-item" data-slot="a" data-id="${activeSyn.aNode}" class="almanac-pill ctrl-btn">
                Read ${escHtml(pA.name)}'s ${escHtml(pA.items[activeSyn.aNode].name)} &rarr;
              </button>
              <button type="button" data-action="switch-to-item" data-slot="b" data-id="${activeSyn.bNode}" class="almanac-pill ctrl-btn">
                Read ${escHtml(pB.name)}'s ${escHtml(pB.items[activeSyn.bNode].name)} &rarr;
              </button>
            </div>
          </div>
        </div>

        <div class="stack-sm">
          ${links.map(s => `
            <button type="button" data-action="select-synastry" data-id="${s.id}"
              class="${activeSyn.id === s.id ? "almanac-pill-active" : "almanac-card"} btn-rect"
              style="width:100%;text-align:left;padding:13px 16px;cursor:pointer;">
              <div class="flex-between">
                <span style="font-size:0.88rem;font-weight:600;">${interp(s.title)}</span>
                <span style="font-size:0.76rem;opacity:0.82;">${escHtml(s.aspectType)} (${escHtml(s.orb)})</span>
              </div>
            </button>
          `).join("")}
        </div>
      </div>
    </div>
  `;
}

// Hover Tooltips on SVG Wheel
function attachWheelTooltips() {
  const stage = document.getElementById("wheelStage");
  const tip = document.getElementById("wheelTooltip");
  if (!stage || !tip) return;
  const canHover = window.matchMedia && window.matchMedia("(hover: hover)").matches;
  if (!canHover) return;

  function positionTip(ev) {
    const rect = stage.getBoundingClientRect();
    const tipW = 248;
    const tipH = tip.offsetHeight || 110;
    let left = ev.clientX - rect.left + 14;
    let top = ev.clientY - rect.top - tipH - 12;
    if (left + tipW > rect.width - 8) left = Math.max(8, ev.clientX - rect.left - tipW - 14);
    if (left < 8) left = 8;
    if (top < 8) top = Math.min(rect.height - tipH - 8, ev.clientY - rect.top + 16);
    tip.style.left = `${left.toFixed(0)}px`;
    tip.style.top = `${top.toFixed(0)}px`;
  }

  stage.querySelectorAll("[data-tip-title]").forEach(el => {
    el.addEventListener("pointerenter", ev => {
      if (ev.pointerType && ev.pointerType !== "mouse" && ev.pointerType !== "pen") return;
      const title = el.getAttribute("data-tip-title") || "";
      const meaning = el.getAttribute("data-tip-meaning") || "";
      const placement = el.getAttribute("data-tip-placement") || "";
      const hint = el.getAttribute("data-tip-hint") || "";
      tip.innerHTML = `
        <div style="font-size:0.76rem;font-weight:700;color:var(--accent);">${escHtml(title)}</div>
        <div style="font-size:0.76rem;margin-top:4px;line-height:1.38;">${escHtml(meaning)}</div>
        ${placement ? `<div style="font-size:0.7rem;margin-top:5px;color:var(--ink-muted);">${escHtml(placement)}</div>` : ""}
        ${hint ? `<div style="font-size:0.7rem;margin-top:4px;font-weight:600;color:var(--air);">${escHtml(hint)}</div>` : ""}
      `;
      tip.classList.add("visible");
      positionTip(ev);
    });
    el.addEventListener("pointermove", ev => {
      if (tip.classList.contains("visible")) positionTip(ev);
    });
    el.addEventListener("pointerleave", () => tip.classList.remove("visible"));
  });
}

// Progressive 4-Control Setup Modal
function openSetupModal({ forceMode = null, forceSlot = null } = {}) {
  state.modalOpen = true;
  state.modalMode = forceMode || state.mode;
  state.modalSlot = forceSlot || (state.modalMode === "couple" ? state.activeSlot : "a");
  state.draftA = cloneObj(state.inputA || defaultBlankInput("Your Chart"));
  state.draftB = cloneObj(state.inputB || defaultBlankInput("Person 2"));
  renderSetupModal();
}

function getActiveDraft() {
  return state.modalMode === "couple" && state.modalSlot === "b" ? state.draftB : state.draftA;
}

function renderSetupModal() {
  const wrap = document.getElementById("setupModalWrap");
  if (!state.modalOpen) {
    wrap.classList.add("hidden");
    wrap.innerHTML = "";
    return;
  }
  wrap.classList.remove("hidden");

  const d = getActiveDraft();
  const resolvedUtc = resolveBirthUtc({
    dateStr: d.dateStr,
    timeStr: d.timeStr,
    timeUnknown: d.timeUnknown,
    ianaTz: d.ianaTz,
    manualOffsetMinutes: d.manualOffsetMinutes
  });

  const offsetOptions = [];
  for (let mins = -720; mins <= 840; mins += 30) {
    offsetOptions.push({ mins, label: formatUtcOffset(mins) });
  }

  const wingChoices = d.ennCore && ENNEAGRAM_CORES[d.ennCore]
    ? ENNEAGRAM_CORES[d.ennCore].wings
    : [];

  const utcNotice = (resolvedUtc.isPre1970 || resolvedUtc.isAmbiguousFold) && !d.timeUnknown
    ? `<span style="font-size:0.72rem;color:var(--fire);">Check historical DST offset for accuracy</span>`
    : "";

  const slotTabsHtml = state.modalMode === "couple"
    ? `<div class="segmented-pill" style="margin-top:10px;">
        <button type="button" data-modal-action="slot" data-slot="a" class="seg-btn ${state.modalSlot === "a" ? "active" : ""}">
          1. ${escHtml(state.draftA.label || "Person 1")}
        </button>
        <button type="button" data-modal-action="slot" data-slot="b" class="seg-btn ${state.modalSlot === "b" ? "active" : ""}">
          2. ${escHtml(state.draftB.label || "Person 2")}
        </button>
      </div>`
    : "";

  const mbtiHelperHtml = state.showMbtiHelper
    ? `<div class="almanac-soft pad-card stack-sm" style="margin-top:8px;font-size:0.78rem;">
        <div style="font-weight:700;">Quick 4-Letter Builder</div>
        <div class="form-grid-2" style="gap:8px;">
          <select id="mbtiE" class="select-box"><option value="I">I \u00B7 Recharge solo</option><option value="E">E \u00B7 Recharge in motion</option></select>
          <select id="mbtiN" class="select-box"><option value="N">N \u00B7 Patterns &amp; concepts</option><option value="S">S \u00B7 Concrete facts &amp; craft</option></select>
          <select id="mbtiT" class="select-box"><option value="T">T \u00B7 Logic &amp; mechanics</option><option value="F">F \u00B7 Values &amp; human impact</option></select>
          <select id="mbtiJ" class="select-box"><option value="J">J \u00B7 Decided structure</option><option value="P">P \u00B7 Open exploration</option></select>
        </div>
        <button type="button" data-modal-action="apply-mbti-helper" class="almanac-pill-active mini-pill">Use These 4 Letters</button>
      </div>`
    : "";

  wrap.innerHTML = `
    <div class="modal-backdrop" data-modal-action="backdrop">
      <div class="modal-panel stack-lg" role="dialog" aria-modal="true" aria-labelledby="modalHeading">
        <div class="divider-bottom flex-between">
          <div>
            <h2 id="modalHeading" class="editorial-serif" style="margin:0;font-size:1.5rem;">Meridian Chart &amp; Type Settings</h2>
            <p class="subtitle-muted">Switch between a personal chart or a two-person synastry almanac.</p>
          </div>
          <button type="button" data-modal-action="close" class="almanac-pill ctrl-btn">Close \u2715</button>
        </div>

        <div class="flex-between">
          <div>
            <div class="field-label" style="margin-bottom:6px;">Almanac Mode</div>
            <div class="segmented-pill">
              <button type="button" data-modal-action="mode" data-mode="solo" class="seg-btn ${state.modalMode === "solo" ? "active" : ""}">Solo (1 Person)</button>
              <button type="button" data-modal-action="mode" data-mode="couple" class="seg-btn ${state.modalMode === "couple" ? "active" : ""}">Couple (2 People)</button>
            </div>
            ${slotTabsHtml}
          </div>
          <div class="flex-wrap-gap">
            <button type="button" data-modal-action="load-sample" class="almanac-pill ctrl-btn">
              Load Sample ${state.modalMode === "couple" ? "Couple (Sagan & Le Guin)" : "Chart (Carl Sagan)"}
            </button>
          </div>
        </div>

        <!-- 4 Fast Starter Controls -->
        <div class="form-grid-2">
          <div>
            <label class="field-label" for="inpDate">1. Birth Date</label>
            <input id="inpDate" type="date" min="1920-01-01" max="2035-12-31" value="${escAttr(d.dateStr)}" class="input-box" />
          </div>

          <div>
            <div class="flex-between" style="margin-bottom:5px;">
              <label class="field-label" for="inpTime" style="margin:0;">2. Birth Time</label>
              <label style="font-size:0.75rem;color:var(--accent);cursor:pointer;display:flex;align-items:center;gap:5px;">
                <input id="inpTimeUnknown" type="checkbox" ${d.timeUnknown ? "checked" : ""} />
                <span>Exact time unknown</span>
              </label>
            </div>
            <input id="inpTime" type="time" value="${escAttr(d.timeStr || "12:00")}" ${d.timeUnknown ? "disabled" : ""} class="input-box" style="${d.timeUnknown ? "opacity:0.45;" : ""}" />
            <div class="field-hint">${d.timeUnknown ? "Uses Solar Whole-Sign mode without guessing a Rising sign." : "Local hospital/birth-certificate time."}</div>
          </div>

          <div class="${d.timeUnknown ? "hidden" : ""}" style="grid-column: 1 / -1;">
            <label class="field-label" for="inpCity">3. Birth City (for Rising Sign, Houses &amp; Timezone)</label>
            <div class="city-dropdown">
              <input id="inpCity" type="text" autocomplete="off" placeholder="Search 4,500+ cities (e.g. Chicago, London, Tokyo)..."
                value="${escAttr(d.cityLabel)}" class="input-box" />
              <div id="cityResultsBox" class="city-results hidden"></div>
            </div>
            <div class="utc-pill-row">
              <span class="utc-badge">Resolved: ${escHtml(resolvedUtc.offsetLabel)}${d.ianaTz ? ` (${escHtml(d.ianaTz)})` : ""}</span>
              <select id="inpManualUtc" class="select-box" style="width:auto;min-height:30px;padding:3px 8px;font-size:0.75rem;">
                <option value="" ${d.manualOffsetMinutes === null ? "selected" : ""}>Auto DST (${escHtml(d.ianaTz || "UTC")})</option>
                ${offsetOptions.map(o => `<option value="${o.mins}" ${d.manualOffsetMinutes === o.mins ? "selected" : ""}>Override: ${o.label}</option>`).join("")}
              </select>
              ${utcNotice}
            </div>
          </div>

          <div>
            <div class="flex-between" style="margin-bottom:5px;">
              <label class="field-label" for="inpMbti" style="margin:0;">4a. Myers-Briggs (Optional)</label>
              <button type="button" data-modal-action="toggle-mbti-helper"
                style="background:none;border:none;color:var(--air);font-size:0.73rem;font-weight:600;cursor:pointer;">
                ${state.showMbtiHelper ? "Hide helper" : "Not sure?"}
              </button>
            </div>
            <select id="inpMbti" class="select-box">
              <option value="">Skip Myers-Briggs</option>
              ${Object.values(MBTI_TYPES).map(m => `<option value="${m.code}" ${d.mbti === m.code ? "selected" : ""}>${m.code} \u00B7 ${escHtml(m.title)}</option>`).join("")}
            </select>
            ${mbtiHelperHtml}
          </div>

          <div>
            <label class="field-label" for="inpEnnCore">4b. Enneagram Type (Optional)</label>
            <select id="inpEnnCore" class="select-box">
              <option value="">Skip Enneagram</option>
              ${Object.values(ENNEAGRAM_CORES).map(e => `<option value="${e.num}" ${Number(d.ennCore) === e.num ? "selected" : ""}>${escHtml(e.name)}</option>`).join("")}
            </select>
          </div>
        </div>

        <!-- Collapsed Advanced Options -->
        <details class="almanac-soft pad-card">
          <summary style="cursor:pointer;font-size:0.83rem;font-weight:700;color:var(--accent);">
            Advanced Options (Display Name, Wing, Instincts, House System &amp; Coordinates)
          </summary>
          <div class="form-grid-2" style="margin-top:14px;">
            <div>
              <label class="field-label" for="inpLabel">Display Name (Kept Local in Browser)</label>
              <input id="inpLabel" type="text" maxlength="32" placeholder="e.g. Alex" value="${escAttr(d.label)}" class="input-box" />
            </div>

            <div>
              <label class="field-label" for="inpHouseSys">House System</label>
              <select id="inpHouseSys" class="select-box">
                <option value="whole-sign" ${d.houseSystem !== "placidus" ? "selected" : ""}>Whole-Sign (Clean 30\u00B0 Houses)</option>
                <option value="placidus" ${d.houseSystem === "placidus" ? "selected" : ""}>Placidus (Quadrant Arcs)</option>
              </select>
            </div>

            <div>
              <label class="field-label" for="inpWing">Enneagram Wing</label>
              <select id="inpWing" class="select-box" ${wingChoices.length ? "" : "disabled"}>
                <option value="">Balanced / Unspecified Wing</option>
                ${wingChoices.map(w => `<option value="${w}" ${d.ennWing === w ? "selected" : ""}>${w} \u00B7 ${escHtml(WING_HINTS[w])}</option>`).join("")}
              </select>
            </div>

            <div>
              <label class="field-label" for="inpInstinct">Instinctual Stack</label>
              <select id="inpInstinct" class="select-box">
                <option value="">Skip Instinctual Stack</option>
                ${Object.values(INSTINCT_STACKS).map(i => `<option value="${i.code}" ${d.instinct === i.code ? "selected" : ""}>${escHtml(i.label)}</option>`).join("")}
              </select>
            </div>

            <div>
              <label class="field-label" for="inpLat">Latitude (\u00B0N positive)</label>
              <input id="inpLat" type="number" step="0.0001" min="-89" max="89" value="${escAttr(d.lat)}" class="input-box" />
            </div>

            <div>
              <label class="field-label" for="inpLon">Longitude (\u00B0E positive)</label>
              <input id="inpLon" type="number" step="0.0001" min="-180" max="180" value="${escAttr(d.lon)}" class="input-box" />
            </div>
          </div>
        </details>

        <div class="divider-top stack-md">
          <div style="font-size:0.75rem;line-height:1.45;color:var(--ink-muted);">
            <strong style="color:var(--ink);">Privacy note:</strong> Display names stay on your device. Chart degrees and personality types are sent to Gemini (<code style="font-size:0.72rem;">store: false</code>) to write your reading; birth timing and coordinates are mathematically inferable from chart degrees.
          </div>
          <div class="flex-between">
            <button type="button" data-modal-action="clear-storage" class="almanac-pill ctrl-btn" style="color:var(--fire);">
              Clear Saved Browser Data
            </button>
            <div class="flex-wrap-gap">
              ${state.modalMode === "couple" && state.modalSlot === "a"
                ? `<button type="button" data-modal-action="slot" data-slot="b" class="almanac-pill ctrl-btn">Next: Person 2 &rarr;</button>`
                : ""}
              <button type="button" data-modal-action="save-generate" class="almanac-pill-active ctrl-btn" style="padding:8px 20px;font-size:0.88rem;">
                Generate ${state.modalMode === "couple" ? "Couple Almanac" : "Personal Almanac"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  wireModalInputs();
}

function syncDraftFromDom() {
  const d = getActiveDraft();
  if (!d) return;
  const dateEl = document.getElementById("inpDate");
  const timeEl = document.getElementById("inpTime");
  const unkEl = document.getElementById("inpTimeUnknown");
  const mbtiEl = document.getElementById("inpMbti");
  const ennEl = document.getElementById("inpEnnCore");
  const wingEl = document.getElementById("inpWing");
  const instEl = document.getElementById("inpInstinct");
  const hsEl = document.getElementById("inpHouseSys");
  const lblEl = document.getElementById("inpLabel");
  const latEl = document.getElementById("inpLat");
  const lonEl = document.getElementById("inpLon");
  const utcEl = document.getElementById("inpManualUtc");

  if (dateEl && dateEl.value) d.dateStr = dateEl.value;
  if (timeEl) d.timeStr = timeEl.value;
  if (unkEl) d.timeUnknown = unkEl.checked;
  if (mbtiEl) d.mbti = mbtiEl.value;
  if (ennEl) {
    const newCore = ennEl.value ? Number(ennEl.value) : null;
    if (newCore !== d.ennCore) {
      d.ennCore = newCore;
      if (d.ennWing && (!newCore || !ENNEAGRAM_CORES[newCore].wings.includes(d.ennWing))) {
        d.ennWing = "";
      }
    }
  }
  if (wingEl && !wingEl.disabled) d.ennWing = wingEl.value;
  if (instEl) d.instinct = instEl.value;
  if (hsEl) d.houseSystem = hsEl.value;
  if (lblEl) d.label = lblEl.value;
  if (latEl && latEl.value !== "") d.lat = Number(latEl.value);
  if (lonEl && lonEl.value !== "") d.lon = Number(lonEl.value);
  if (utcEl) {
    d.manualOffsetMinutes = utcEl.value === "" ? null : Number(utcEl.value);
  }
}

function wireModalInputs() {
  const rerenderIds = ["inpDate", "inpTime", "inpTimeUnknown", "inpEnnCore", "inpManualUtc"];
  for (const id of rerenderIds) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("change", () => {
        syncDraftFromDom();
        renderSetupModal();
      });
    }
  }

  for (const id of ["inpMbti", "inpWing", "inpInstinct", "inpHouseSys", "inpLabel", "inpLat", "inpLon"]) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", () => syncDraftFromDom());
    }
  }

  const cityInp = document.getElementById("inpCity");
  const resultsBox = document.getElementById("cityResultsBox");
  if (cityInp && resultsBox) {
    cityInp.addEventListener("input", () => {
      const q = cityInp.value.trim().toLowerCase();
      getActiveDraft().cityLabel = cityInp.value;
      if (q.length < 2) {
        resultsBox.classList.add("hidden");
        return;
      }
      const matches = [];
      for (const row of appData.cities) {
        const [name, region, cc, lat, lon, tz, alt] = row;
        const full = region ? `${name}, ${region}, ${cc}` : `${name}, ${cc}`;
        const lowFull = full.toLowerCase();
        if (lowFull.startsWith(q) || (alt && alt.startsWith(q)) || lowFull.includes(q)) {
          matches.push({ full, lat, lon, tz, starts: lowFull.startsWith(q) ? 0 : 1 });
          if (matches.length >= 24) break;
        }
      }
      matches.sort((a, b) => a.starts - b.starts);
      const top = matches.slice(0, 8);
      if (!top.length) {
        resultsBox.classList.add("hidden");
        return;
      }
      resultsBox.innerHTML = top
        .map(
          (m, idx) => `
          <button type="button" class="city-option" data-city-idx="${idx}">
            <div style="font-weight:600;">${escHtml(m.full)}</div>
            <div style="font-size:0.72rem;color:var(--ink-muted);">${escHtml(m.tz)} \u00B7 ${m.lat.toFixed(2)}\u00B0, ${m.lon.toFixed(2)}\u00B0</div>
          </button>
        `
        )
        .join("");
      resultsBox.classList.remove("hidden");

      resultsBox.querySelectorAll("[data-city-idx]").forEach(btn => {
        btn.addEventListener("click", () => {
          const picked = top[Number(btn.getAttribute("data-city-idx"))];
          if (!picked) return;
          syncDraftFromDom();
          const d = getActiveDraft();
          d.cityLabel = picked.full;
          d.lat = picked.lat;
          d.lon = picked.lon;
          d.ianaTz = picked.tz;
          d.manualOffsetMinutes = null;
          renderSetupModal();
        });
      });
    });
  }
}

function renderAll() {
  renderHeader();
  const profile = getActiveProfile();
  const main = document.getElementById("mainView");
  if (state.tab === "wheel") {
    main.innerHTML = renderWheelTab(profile);
  } else if (state.tab === "houses") {
    main.innerHTML = renderHousesTab(profile);
  } else if (state.tab === "wiring") {
    main.innerHTML = renderWiringTab(profile);
  } else {
    main.innerHTML = renderSynastryTab();
  }
  attachWheelTooltips();
}

// Global Event Delegation
function setupGlobalEvents() {
  document.addEventListener("click", ev => {
    const modalBtn = ev.target.closest("[data-modal-action]");
    if (modalBtn) {
      const act = modalBtn.getAttribute("data-modal-action");
      if (act === "backdrop" && ev.target !== modalBtn) return;
      if (act === "close" || act === "backdrop") {
        state.modalOpen = false;
        renderSetupModal();
        return;
      }
      if (act === "mode") {
        syncDraftFromDom();
        state.modalMode = modalBtn.getAttribute("data-mode") === "couple" ? "couple" : "solo";
        if (state.modalMode === "solo") state.modalSlot = "a";
        renderSetupModal();
        return;
      }
      if (act === "slot") {
        syncDraftFromDom();
        state.modalSlot = modalBtn.getAttribute("data-slot") === "b" ? "b" : "a";
        renderSetupModal();
        return;
      }
      if (act === "toggle-mbti-helper") {
        syncDraftFromDom();
        state.showMbtiHelper = !state.showMbtiHelper;
        renderSetupModal();
        return;
      }
      if (act === "apply-mbti-helper") {
        syncDraftFromDom();
        const code = ["mbtiE", "mbtiN", "mbtiT", "mbtiJ"]
          .map(id => document.getElementById(id)?.value || "")
          .join("");
        if (MBTI_TYPES[code]) {
          getActiveDraft().mbti = code;
          state.showMbtiHelper = false;
          renderSetupModal();
        }
        return;
      }
      if (act === "load-sample") {
        state.draftA = cloneObj(appData.samples.sagan);
        state.draftB = cloneObj(appData.samples.leguin);
        renderSetupModal();
        return;
      }
      if (act === "clear-storage") {
        try {
          localStorage.clear();
        } catch (_e) { /* noop */ }
        if (window.location.hash) {
          history.replaceState(null, "", window.location.pathname + window.location.search);
        }
        state.mode = "solo";
        state.inputA = cloneObj(appData.samples.sagan);
        state.inputB = null;
        state.modalOpen = false;
        renderSetupModal();
        recomputeAllAndSynthesize({ save: false });
        showToast("Cleared saved browser data.");
        return;
      }
      if (act === "save-generate") {
        syncDraftFromDom();
        state.mode = state.modalMode;
        state.inputA = cloneObj(state.draftA);
        state.inputB = state.mode === "couple" ? cloneObj(state.draftB) : state.inputB;
        state.activeSlot = "a";
        state.selectedId = "sun";
        state.modalOpen = false;
        if (window.location.hash) {
          history.replaceState(null, "", window.location.pathname + window.location.search);
        }
        renderSetupModal();
        recomputeAllAndSynthesize({ save: true });
        return;
      }
    }

    const actionEl = ev.target.closest("[data-action]");
    if (!actionEl) return;
    const action = actionEl.getAttribute("data-action");

    if (action === "open-modal") {
      openSetupModal();
    } else if (action === "set-mode") {
      const targetMode = actionEl.getAttribute("data-mode");
      if (targetMode === state.mode) return;
      if (targetMode === "couple" && !state.inputB) {
        openSetupModal({ forceMode: "couple", forceSlot: "b" });
        return;
      }
      state.mode = targetMode;
      if (state.mode === "solo" && state.tab === "synastry") state.tab = "wheel";
      recomputeAllAndSynthesize({ save: true });
    } else if (action === "switch-slot") {
      const slot = actionEl.getAttribute("data-slot");
      if (slot && slot !== state.activeSlot) {
        state.activeSlot = slot;
        renderAll();
      }
    } else if (action === "toggle-theme") {
      state.theme = state.theme === "night" ? "parchment" : "night";
      persistState();
      renderAll();
    } else if (action === "copy-share") {
      const hash = encodeShareFragment(state.mode, state.inputA, state.inputB);
      const url = `${window.location.origin}${window.location.pathname}${hash}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
          showToast("Copied shareable link (encodes birth & type inputs).");
        });
      } else {
        window.location.hash = hash;
        showToast("Updated URL bar with shareable link.");
      }
    } else if (action === "set-tab") {
      state.tab = actionEl.getAttribute("data-tab") || "wheel";
      renderAll();
    } else if (action === "select-item") {
      const id = actionEl.getAttribute("data-id") || "sun";
      state.selectedId = id;
      if (id.startsWith("house-")) state.pickerGroup = "houses";
      else if (id.startsWith("pattern-")) state.pickerGroup = "patterns";
      else state.pickerGroup = "planets";
      renderAll();
    } else if (action === "inspect-item") {
      const id = actionEl.getAttribute("data-id") || "sun";
      state.tab = "wheel";
      state.selectedId = id;
      if (id.startsWith("house-")) state.pickerGroup = "houses";
      else if (id.startsWith("pattern-")) state.pickerGroup = "patterns";
      else state.pickerGroup = "planets";
      renderAll();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (action === "switch-to-item") {
      const slot = actionEl.getAttribute("data-slot") || "a";
      const id = actionEl.getAttribute("data-id") || "sun";
      state.activeSlot = slot;
      state.tab = "wheel";
      state.selectedId = id;
      if (id.startsWith("house-")) state.pickerGroup = "houses";
      else if (id.startsWith("pattern-")) state.pickerGroup = "patterns";
      else state.pickerGroup = "planets";
      renderAll();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (action === "aspect-filter") {
      state.aspectFilter = actionEl.getAttribute("data-filter") || "patterns";
      renderAll();
    } else if (action === "picker-group") {
      state.pickerGroup = actionEl.getAttribute("data-group") || "planets";
      renderAll();
    } else if (action === "toggle-key") {
      state.showKey = !state.showKey;
      renderAll();
    } else if (action === "select-synastry") {
      state.synastryId = actionEl.getAttribute("data-id") || "syn-1";
      renderAll();
    } else if (action === "scroll-reading") {
      const card = document.getElementById("inspectorCard");
      if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (action === "scroll-wheel") {
      const col = document.getElementById("wheelColumn");
      if (col) col.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  window.addEventListener(
    "scroll",
    () => {
      const btn = document.getElementById("mobileWheelJump");
      const card = document.getElementById("inspectorCard");
      if (!btn || !card || state.tab !== "wheel") {
        if (btn) btn.classList.add("hidden");
        return;
      }
      const rect = card.getBoundingClientRect();
      if (rect.top < 120) btn.classList.remove("hidden");
      else btn.classList.add("hidden");
    },
    { passive: true }
  );
}

async function initApp() {
  const [chironResp, citiesResp, samplesResp] = await Promise.all([
    fetch("./data/chiron_1920_2040.json"),
    fetch("./data/cities.json"),
    fetch("./data/samples.json")
  ]);
  appData.chironTable = await chironResp.json();
  const citiesJson = await citiesResp.json();
  appData.cities = citiesJson.cities || [];
  appData.samples = await samplesResp.json();

  setupGlobalEvents();

  // Priority 1: #v1= shared URL fragment
  const shared = decodeShareFragment(window.location.hash);
  if (shared) {
    state.mode = shared.mode;
    state.inputA = shared.inputA;
    state.inputB = shared.inputB;
    await recomputeAllAndSynthesize({ save: false });
    return;
  }

  // Priority 2: Saved localStorage profile
  try {
    const savedRaw = localStorage.getItem(STORAGE_KEY);
    if (savedRaw) {
      const saved = JSON.parse(savedRaw);
      if (saved && saved.inputA) {
        state.mode = saved.mode === "couple" && saved.inputB ? "couple" : "solo";
        state.theme = saved.theme === "parchment" ? "parchment" : "night";
        state.inputA = saved.inputA;
        state.inputB = saved.inputB || null;
        await recomputeAllAndSynthesize({ save: false });
        return;
      }
    }
  } catch (_e) {
    // Fall through to first-visit onboarding
  }

  // Priority 3: Clean first-visit state with Sample Almanac underneath + Setup Modal open
  state.mode = "solo";
  state.inputA = cloneObj(appData.samples.sagan);
  state.inputB = cloneObj(appData.samples.leguin);
  await recomputeAllAndSynthesize({ save: false });
  openSetupModal({ forceMode: "solo", forceSlot: "a" });
}

initApp();

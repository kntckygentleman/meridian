// Meridian v2 UI Controller:
// Calm Tactile Editorial Hierarchy, Progressive Disclosure (Detail Drawer & CSS Grid Drawers),
// Sliding Thumbs, Tactile Trait Explorers, Vector Wheels, Declination Ladder, Transits,
// Lazy 32,500-City Search, and Offline Preloaded Bundle Support.

import {
  decodeShareFragment,
  encodeShareFragment,
  fetchCoupleSynthesis,
  fetchPortraitSynthesis,
  interpolateNames,
  mergeAiCoupleData,
  mergeAiPortraitData
} from "./api.js";
import { ASSESSMENT_COUNTS } from "./assessments.js";
import { matchBestCity, searchCities } from "./cities-search.js";
import {
  MANUAL_TIMEZONE_GROUPS,
  computeBodies,
  computeHelioBodies,
  findManualTimezoneOption,
  resolveBirthUtc
} from "./ephemeris.js";
import { applyBaselineSynthesis, hydrateTransitReadings } from "./fallback-synthesis.js";
import { computeAnglesAndHouses } from "./houses.js";
import { GEO_BODY_IDS, HELIO_BODY_IDS, MAGI_ASPECT_META, buildMagiCoupleAnalysis } from "./magi.js";
import { computeCrossPersonPairReading, computeSelfLayerCrossRef, listProfileActiveTraits } from "./multisystem.js";
import { renderOnboardingScreen, setupOnboardingEvents, startOnboardingFlow } from "./onboarding-ui.js";
import {
  PASSPORT_STORAGE_KEY,
  createEmptyProvenance,
  createSavedPersonRecord,
  hasAtLeastOneActiveMetric,
  loadSavedPassport,
  normalizeRelationshipContext,
  parsePassportBackup,
  removeSavedPerson,
  serializePassportBackup,
  upsertSavedPerson
} from "./passport.js";
import { ASPECT_META, PLANET_IDS, QUINCUNX_HINT, computeSynastryPairs } from "./patterns.js";
import {
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
  appData,
  buildAstronomicalProfile,
  cleanBlankDraft,
  ensureCitiesLoaded,
  formatFriendlyTime,
  persistState,
  remapSelectionForModeChange,
  resolveDisplayLabel,
  state
} from "./state.js";
import { computePersonalTransits, formatLocalIsoDate, resolveTransitTargetDate } from "./transits.js";
import {
  ENNEAGRAM_CORES,
  FUNCTION_META,
  FUNCTION_PAIRS_GUIDE,
  INSTINCT_DRIVE_META,
  INSTINCT_STACKS,
  MBTI_TYPES,
  RELATIONSHIP_CONTEXTS,
  SYSTEM_EXPLAINERS,
  WING_HINTS,
  buildCoupleCognitiveBridge
} from "./typology.js";
import {
  renderConcentricBiWheelSVG,
  renderFoldedDeclinationScaleSVG,
  renderNatalWheelSVG,
  renderTransitTimelineSVG
} from "./wheel-svg.js";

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

function prefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

function showToast(msg) {
  const el = document.getElementById("toastBanner");
  if (!el) return;
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add("hidden"), 3400);
}

function canonicalInterp(txt) {
  return interpolateNames(
    txt,
    state.profileA?.name || "Person 1",
    state.profileB?.name || "Person 2"
  );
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
  if (!profile || profile.isTypologyOnly || !profile.items) return null;
  const isMagi = profile.effectiveHouseSystem === "magi";
  const isHelio = isMagi && state.magiFrame === "helio";

  if (isHelio) {
    if (profile.helioItems?.[id]) return profile.helioItems[id];
    const hp = (profile.magi?.helioPolygons || []).find(x => x.id === id);
    if (hp) return hp;
    return profile.helioItems?.earth || Object.values(profile.helioItems || {})[0];
  }

  if (profile.items[id]) return profile.items[id];
  if (!isMagi) {
    const h = profile.houses.find(x => x.id === id);
    if (h) return h;
  }
  const polyPool = isMagi ? (profile.magi?.geoPolygons || []) : (profile.patterns || []);
  const p = polyPool.find(x => x.id === id);
  if (p) return p;
  return profile.items.sun;
}

// ============================================================================
// Motion & Persistent Overlay State + Choreography Helpers
// ============================================================================

let _lastNavSig = "";
let _lastPickerSig = "";
let _profilePopoverOpen = false;
let _drawerOpen = false;
let _drawerTriggerEl = null;
const _openDrawers = new Set();

function syncSlidingThumb(containerEl, activeSel, thumbClass) {
  if (!containerEl) return;
  const activeBtn = containerEl.querySelector(activeSel);
  if (!activeBtn) return;
  let thumb = containerEl.querySelector(`.${thumbClass}`);
  if (!thumb) {
    thumb = document.createElement("span");
    thumb.className = thumbClass;
    thumb.setAttribute("aria-hidden", "true");
    containerEl.prepend(thumb);
  }
  const x = activeBtn.offsetLeft;
  const w = activeBtn.offsetWidth;
  if (w > 0) {
    thumb.style.setProperty("--thumb-x", `${x}px`);
    thumb.style.setProperty("--thumb-w", `${w}px`);
    if (containerEl.getAttribute("data-thumb-ready") !== "1") {
      requestAnimationFrame(() => containerEl.setAttribute("data-thumb-ready", "1"));
    }
  }
}

function syncAllSlidingThumbs() {
  const desktopNav = document.getElementById("desktopTabsNav");
  const mobileDock = document.getElementById("mobileBottomNav");
  if (desktopNav) syncSlidingThumb(desktopNav, ".nav-pill-btn.active", "nav-sliding-thumb");
  if (mobileDock) syncSlidingThumb(mobileDock, ".dock-tab-btn.active", "dock-sliding-thumb");
  document.querySelectorAll("#appShell .seg-clean").forEach(seg => {
    syncSlidingThumb(seg, ".seg-clean-btn.active", "seg-thumb");
  });
}

function swapWithCrossfade(el, nextHtml) {
  if (!el) return;
  el.innerHTML = nextHtml;
  if (prefersReducedMotion()) return;
  el.classList.remove("crossfade-swap");
  void el.offsetWidth;
  el.classList.add("crossfade-swap");
}

function updateBodyScrollLock() {
  document.body.style.overflow = state.modalOpen || _drawerOpen ? "hidden" : "";
}

function renderGridDrawer({ id, title, subtitle = "", badge = "", bodyHtml, open = false, surface = false }) {
  const isOpen = open || _openDrawers.has(id);
  return `
    <div id="gd-${escAttr(id)}" class="grid-drawer ${surface ? "grid-drawer-surface" : ""} ${isOpen ? "is-open" : ""}" data-drawer-id="${escAttr(id)}">
      <button type="button" data-action="toggle-grid-drawer" data-drawer-id="${escAttr(id)}" class="grid-drawer-trigger" aria-expanded="${isOpen ? "true" : "false"}">
        <div style="min-width:0;">
          <div class="grid-drawer-title">${escHtml(title)}</div>
          ${subtitle ? `<div class="grid-drawer-meta">${escHtml(subtitle)}</div>` : ""}
        </div>
        <div class="flex-wrap-gap" style="gap:8px;flex-shrink:0;">
          ${badge ? `<span class="tag-badge">${escHtml(badge)}</span>` : ""}
          <span class="drawer-chevron" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="4 6 8 10 12 6" /></svg>
          </span>
        </div>
      </button>
      <div class="grid-drawer-body">
        <div class="grid-drawer-inner">
          <div class="grid-drawer-content">${bodyHtml}</div>
        </div>
      </div>
    </div>
  `;
}

function toggleGridDrawer(triggerBtn) {
  const wrap = triggerBtn.closest(".grid-drawer");
  if (!wrap) return;
  const id = wrap.getAttribute("data-drawer-id") || "";
  const nextOpen = !wrap.classList.contains("is-open");
  wrap.classList.toggle("is-open", nextOpen);
  triggerBtn.setAttribute("aria-expanded", nextOpen ? "true" : "false");
  if (id) {
    if (nextOpen) _openDrawers.add(id);
    else _openDrawers.delete(id);
  }
  if (nextOpen) {
    requestAnimationFrame(() => syncAllSlidingThumbs());
  }
}

function openDetailDrawer({ kicker = "", title = "", metaHtml = "", bodyHtml = "", footerHtml = "", triggerEl = null }) {
  const root = document.getElementById("detailDrawerRoot");
  if (!root) return;
  _drawerTriggerEl = triggerEl || document.activeElement;
  _drawerOpen = true;
  closeProfilePopover({ silent: true });

  const savedRosterHtml = (state.savedPeople || []).length > 0
    ? `<div class="stack-xs">
        <div class="flex-between">
          <div class="kicker-upper">Saved People</div>
          <button type="button" data-action="add-roster-person" class="btn-text-link" style="font-size:0.74rem;">+ Add</button>
        </div>
        <div class="roster-chip-wrap">
          ${state.savedPeople.map(person => {
            const active = state.mode === "couple" && state.activePersonId === person.id;
            const ctxLabel = RELATIONSHIP_CONTEXTS[person.relationshipContext]?.label || "Romantic";
            return `
              <button type="button" data-action="select-roster-person" data-pid="${escAttr(person.id)}"
                class="roster-chip ${active ? "active" : ""}">
                <span>${escHtml(person.input?.label || "Person")}</span>
                <span class="roster-chip-ctx">${escHtml(ctxLabel)}</span>
              </button>
            `;
          }).join("")}
        </div>
      </div>`
    : "";

  root.innerHTML = `
    <div class="drawer-backdrop" data-action="close-detail-drawer"></div>
    <aside class="drawer-sheet" role="dialog" aria-modal="true" aria-labelledby="detailDrawerTitle">
      <div class="drawer-header">
        <div class="sheet-grabber" aria-hidden="true"></div>
        <div class="flex-between" style="align-items:flex-start;">
          <div style="min-width:0;">
            ${kicker ? `<div class="kicker-upper" style="color:var(--accent);">${escHtml(kicker)}</div>` : ""}
            <h2 id="detailDrawerTitle" class="editorial-serif" style="margin:3px 0 0;font-size:1.42rem;line-height:1.2;">${escHtml(title)}</h2>
            ${metaHtml ? `<div class="meta-line" style="margin-top:6px;">${metaHtml}</div>` : ""}
          </div>
          <button id="detailDrawerCloseBtn" type="button" data-action="close-detail-drawer" class="btn-icon-circle" aria-label="Close detail sheet">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></svg>
          </button>
        </div>
      </div>
      <div class="drawer-scroll-body stack-md">${bodyHtml}</div>
      ${footerHtml ? `<div class="drawer-footer">${footerHtml}</div>` : ""}
    </aside>
  `;

  root.setAttribute("aria-hidden", "false");
  updateBodyScrollLock();
  requestAnimationFrame(() => {
    root.classList.add("is-open");
    attachWheelTooltips();
    document.getElementById("detailDrawerCloseBtn")?.focus({ preventScroll: true });
  });
}

function closeDetailDrawer() {
  const root = document.getElementById("detailDrawerRoot");
  if (!root || !_drawerOpen) return;
  _drawerOpen = false;
  root.classList.remove("is-open");
  root.setAttribute("aria-hidden", "true");
  updateBodyScrollLock();
  if (_drawerTriggerEl && typeof _drawerTriggerEl.focus === "function" && document.body.contains(_drawerTriggerEl)) {
    _drawerTriggerEl.focus({ preventScroll: true });
  }
  _drawerTriggerEl = null;
}

// ============================================================================
// Ephemeris & Synthesis Orchestration
// ============================================================================

function recomputeTransitsSync() {
  const Astronomy = globalThis.Astronomy || window.Astronomy;
  const targetDate = resolveTransitTargetDate(state.transitDateStr, { useNow: state.transitUseNow });
  state.transitDateStr = formatLocalIsoDate(targetDate);

  if (state.profileA && !state.profileA.isTypologyOnly) {
    state.transitsA = computePersonalTransits(Astronomy, targetDate, state.profileA, appData.chironTable);
  } else {
    state.transitsA = null;
  }
  if (state.mode === "couple" && state.profileB && !state.profileB.isTypologyOnly) {
    state.transitsB = computePersonalTransits(Astronomy, targetDate, state.profileB, appData.chironTable);
    if (state.transitsA) {
      hydrateTransitReadings(state.transitsA, state.profileA, state.transitsB, state.profileB, state.relationshipContext);
      hydrateTransitReadings(state.transitsB, state.profileB, state.transitsA, state.profileA, state.relationshipContext);
    } else {
      hydrateTransitReadings(state.transitsB, state.profileB, null, null, state.relationshipContext);
    }
  } else {
    state.transitsB = null;
    if (state.transitsA) {
      hydrateTransitReadings(state.transitsA, state.profileA, null, null, state.relationshipContext);
    }
  }
}

let activeSynthRunId = 0;
const _synthCache = new Map();

function profileSynthSignature(p) {
  if (!p) return "";
  return [
    p.utcDate ? p.utcDate.toISOString() : "skip",
    p.effectiveHouseSystem,
    p.timeUnknown ? "u" : "k",
    p.mbti || "",
    p.ennCore || "",
    p.ennWing || "",
    p.instinct || ""
  ].join("|");
}

function selectActivePerson(personId, { switchTab = null } = {}) {
  const person = (state.savedPeople || []).find(p => p.id === personId);
  if (!person) return false;
  state.activePersonId = person.id;
  state.mode = "couple";
  state.inputB = cloneObj(person.input);
  state.inputB.label = resolveDisplayLabel(state.inputB, "couple", "b");
  state.provenanceB = cloneObj(person.provenance || createEmptyProvenance());
  state.relationshipContext = normalizeRelationshipContext(person.relationshipContext);
  state.relCrossKeyA = "";
  state.relCrossKeyB = "";
  state.activeSlot = "a";
  if (switchTab) state.tab = switchTab;
  recomputeAllAndSynthesize({ save: true });
  return true;
}

function commitPersonBAndReturnHome({ personId = null, relationshipContext, inputA = null, provenanceA = null, inputB, provenanceB } = {}) {
  if (!inputB || !hasAtLeastOneActiveMetric(inputB)) return;
  if (!state.inputA && inputA && hasAtLeastOneActiveMetric(inputA)) {
    state.inputA = cloneObj(inputA);
    state.inputA.label = resolveDisplayLabel(state.inputA, "couple", "a");
    if (provenanceA) state.provenanceA = cloneObj(provenanceA);
  }
  const cleanInp = cloneObj(inputB);
  cleanInp.label = resolveDisplayLabel(cleanInp, "couple", "b");
  if (state.inputA && !state.inputA.birthSkipped && !cleanInp.birthSkipped) {
    cleanInp.houseSystem = state.inputA.houseSystem || "placidus";
  }
  const relCtx = normalizeRelationshipContext(relationshipContext);
  const rec = createSavedPersonRecord({
    id: personId || undefined,
    input: cleanInp,
    provenance: provenanceB,
    relationshipContext: relCtx
  });
  const isUpdate = Boolean(personId && (state.savedPeople || []).some(p => p.id === personId));
  state.savedPeople = upsertSavedPerson(state.savedPeople, rec);
  state.activePersonId = rec.id;
  state.viewMode = "almanac";
  state.modalOpen = false;
  state.isSamplePreview = false;
  state.isSharedPreview = false;
  state.mode = "couple";
  state.relationshipContext = rec.relationshipContext;
  state.inputB = cloneObj(rec.input);
  state.provenanceB = cloneObj(rec.provenance);
  state.relCrossKeyA = "";
  state.relCrossKeyB = "";
  state.activeSlot = "a";
  state.tab = state.inputA?.birthSkipped ? "wiring" : "wheel";
  state.selectedId = state.inputA?.houseSystem === "magi" && state.magiFrame === "helio" ? "earth" : "sun";
  recomputeAllAndSynthesize({ save: true });
  window.scrollTo({ top: 0, behavior: "auto" });
  showToast(isUpdate ? `Updated ${rec.input.label}.` : `Saved ${rec.input.label} for Together Mode.`);
}

function recomputeChartsSync() {
  state.relationshipContext = normalizeRelationshipContext(state.relationshipContext);
  state.profileA = buildAstronomicalProfile("a", state.inputA, state.mode, appData.chironTable);

  if (state.mode === "couple" && state.inputB) {
    if (!state.inputA.birthSkipped && !state.inputB.birthSkipped) {
      state.inputB.houseSystem = state.inputA.houseSystem || "placidus";
    }
    state.profileB = buildAstronomicalProfile("b", state.inputB, "couple", appData.chironTable);
    const bothHaveSky = !state.profileA.isTypologyOnly && !state.profileB.isTypologyOnly;
    state.synastry = bothHaveSky ? computeSynastryPairs(state.profileA, state.profileB, state.relationshipContext) : null;
    state.magiCouple = bothHaveSky ? buildMagiCoupleAnalysis(state.profileA, state.profileB) : null;
    applyBaselineSynthesis(state.profileA, state.profileB, state.synastry, state.magiCouple, state.relationshipContext);
    applyBaselineSynthesis(state.profileB, state.profileA, null, null, state.relationshipContext);
  } else {
    state.mode = "solo";
    state.activeSlot = "a";
    if (state.tab === "synastry") state.tab = "wheel";
    state.profileB = null;
    state.synastry = null;
    state.magiCouple = null;
    applyBaselineSynthesis(state.profileA, null, null, null, state.relationshipContext);
  }

  const activeProf = getActiveProfile();
  if (activeProf.isTypologyOnly && state.tab !== "synastry") {
    state.tab = "wiring";
  }
  state.selectedId = remapSelectionForModeChange(
    state.selectedId,
    activeProf.effectiveHouseSystem,
    state.magiFrame,
    activeProf
  );
  if (activeProf.effectiveHouseSystem === "magi" && state.pickerGroup === "houses") {
    state.pickerGroup = "planets";
  }

  const traitsA = listProfileActiveTraits(state.profileA);
  if (!traitsA.some(t => t.key === state.selfCrossKeyA)) {
    state.selfCrossKeyA = state.profileA.multisystem?.defaultSelfPair?.keyA || traitsA[0]?.key || "";
  }
  if (!traitsA.some(t => t.key === state.selfCrossKeyB)) {
    state.selfCrossKeyB = state.profileA.multisystem?.defaultSelfPair?.keyB || traitsA[1]?.key || traitsA[0]?.key || "";
  }
  if (state.profileB) {
    const traitsB = listProfileActiveTraits(state.profileB);
    if (!traitsA.some(t => t.key === state.relCrossKeyA)) {
      state.relCrossKeyA = state.profileA.relationshipMultisystem?.defaultRelPair?.keyA || traitsA[0]?.key || "";
    }
    if (!traitsB.some(t => t.key === state.relCrossKeyB)) {
      state.relCrossKeyB = state.profileA.relationshipMultisystem?.defaultRelPair?.keyB || traitsB[0]?.key || "";
    }
  }

  recomputeTransitsSync();
}

async function recomputeAllAndSynthesize({ save = true } = {}) {
  recomputeChartsSync();

  if (save && !state.isSharedPreview) {
    persistState();
  }

  if (state.profileA?.isTypologyOnly) {
    activeSynthRunId++;
    state.synthStatus = "ready";
    renderAll();
    return;
  }

  const sigA = profileSynthSignature(state.profileA);
  const sigB = state.profileB ? profileSynthSignature(state.profileB) : "";
  const keyA = `p:${sigA}`;
  const keyB = sigB ? `p:${sigB}` : "";
  const keyC = sigB ? `c:${sigA}:${sigB}:${state.relationshipContext}` : "";

  if (state.mode === "solo" && _synthCache.has(keyA)) {
    activeSynthRunId++;
    mergeAiPortraitData(state.profileA, _synthCache.get(keyA));
    state.synthStatus = "ai_live";
    renderAll();
    return;
  }
  if (state.mode === "couple" && _synthCache.has(keyA) && _synthCache.has(keyB) && _synthCache.has(keyC)) {
    activeSynthRunId++;
    mergeAiPortraitData(state.profileA, _synthCache.get(keyA));
    mergeAiPortraitData(state.profileB, _synthCache.get(keyB));
    mergeAiCoupleData(state.profileA, state.profileB, state.synastry, _synthCache.get(keyC), state.magiCouple);
    state.synthStatus = "ai_live";
    renderAll();
    return;
  }

  const runId = ++activeSynthRunId;
  state.synthStatus = "weaving";
  renderAll();

  try {
    if (state.mode === "solo") {
      const resA = _synthCache.has(keyA)
        ? { ok: true, data: _synthCache.get(keyA) }
        : await fetchPortraitSynthesis(state.profileA);
      if (runId !== activeSynthRunId) return;
      if (resA.ok && resA.data) {
        _synthCache.set(keyA, resA.data);
        mergeAiPortraitData(state.profileA, resA.data);
        state.synthStatus = "ai_live";
      } else {
        state.synthStatus = "baseline";
      }
    } else {
      const [resA, resB, resC] = await Promise.all([
        _synthCache.has(keyA) ? Promise.resolve({ ok: true, data: _synthCache.get(keyA) }) : fetchPortraitSynthesis(state.profileA),
        _synthCache.has(keyB) ? Promise.resolve({ ok: true, data: _synthCache.get(keyB) }) : fetchPortraitSynthesis(state.profileB),
        _synthCache.has(keyC) ? Promise.resolve({ ok: true, data: _synthCache.get(keyC) }) : fetchCoupleSynthesis(state.profileA, state.profileB, state.synastry, state.magiCouple, state.relationshipContext)
      ]);
      if (runId !== activeSynthRunId) return;
      let anyAi = false;
      if (resA.ok && resA.data) {
        _synthCache.set(keyA, resA.data);
        mergeAiPortraitData(state.profileA, resA.data);
        anyAi = true;
      }
      if (resB.ok && resB.data) {
        _synthCache.set(keyB, resB.data);
        mergeAiPortraitData(state.profileB, resB.data);
        anyAi = true;
      }
      if (resC.ok && resC.data) {
        _synthCache.set(keyC, resC.data);
        mergeAiCoupleData(state.profileA, state.profileB, state.synastry, resC.data, state.magiCouple);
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

// ============================================================================
// App Chrome Icons, Minimal Persistent Topbar & Profile Popover
// ============================================================================

const ELEMENT_COLOR_VAR = {
  Fire: "--fire",
  Earth: "--earth",
  Air: "--air",
  Water: "--water"
};

function navTabIconSvg(tabId) {
  if (tabId === "wheel") {
    return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3.2" /><line x1="12" y1="3" x2="12" y2="8.8" /><line x1="12" y1="15.2" x2="12" y2="21" /><line x1="3" y1="12" x2="8.8" y2="12" /><line x1="15.2" y1="12" x2="21" y2="12" /></svg>`;
  }
  if (tabId === "wiring") {
    return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z" /></svg>`;
  }
  if (tabId === "transits") {
    return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.7 6.7 0 0 0 9.8 9.8z" /></svg>`;
  }
  if (tabId === "synastry") {
    return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="12" r="5.5" /><circle cx="15" cy="12" r="5.5" /></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></svg>`;
}

function themeIconSvg(theme) {
  if (theme === "night") {
    return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4" /><line x1="12" y1="2.5" x2="12" y2="5" /><line x1="12" y1="19" x2="12" y2="21.5" /><line x1="2.5" y1="12" x2="5" y2="12" /><line x1="19" y1="12" x2="21.5" y2="12" /><line x1="5.2" y1="5.2" x2="7" y2="7" /><line x1="17" y1="17" x2="18.8" y2="18.8" /><line x1="18.8" y1="5.2" x2="17" y2="7" /><line x1="7" y1="17" x2="5.2" y2="18.8" /></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.2A8 8 0 1 1 9.8 3.5a6.5 6.5 0 0 0 10.7 10.7z" /></svg>`;
}

function buildCoreAnchorsList(p) {
  const isMagi = p.effectiveHouseSystem === "magi";
  const isTypoOnly = Boolean(p.isTypologyOnly);
  const anchors = [];
  if (!isTypoOnly && p.items?.sun) {
    anchors.push(
      { action: isMagi ? "inspect-geo-item" : "inspect-item", id: "sun", glyph: "\u2609\uFE0E", label: `${p.items.sun.signName} Sun` },
      { action: isMagi ? "inspect-geo-item" : "inspect-item", id: "moon", glyph: "\u263D\uFE0E", label: `${p.items.moon.signName} Moon` }
    );
    if (isMagi) {
      if (p.helioItems?.earth) {
        anchors.push({ action: "inspect-helio-item", id: "earth", glyph: "\u2295\uFE0E", label: `${p.helioItems.earth.signName} Earth` });
      }
      anchors.push({ action: "inspect-geo-item", id: "chiron", glyph: "\u26B7\uFE0E", label: `${p.items.chiron.signName} Chiron` });
    } else {
      anchors.push({
        action: "inspect-item",
        id: "asc",
        glyph: "\u2197",
        label: p.timeUnknown ? `Solar ${p.items.sun.signName}` : `${p.items.asc.signName} Rising`
      });
    }
  } else {
    anchors.push({
      action: "launch-onboarding-step",
      id: "birth",
      glyph: "+",
      label: "Add Birth Sky"
    });
  }
  return anchors;
}

function renderProfilePopoverContent() {
  const root = document.getElementById("profilePopoverRoot");
  if (!root) return;
  const p = getActiveProfile();
  const isTypoOnly = Boolean(p.isTypologyOnly);
  const orbColorVar = !isTypoOnly && p.items?.sun
    ? (ELEMENT_COLOR_VAR[p.items.sun.element] || "--accent")
    : "--accent";
  const initialChar = (p.name || "M").trim().slice(0, 1).toUpperCase();
  const anchors = buildCoreAnchorsList(p);
  const typoParts = [p.mbti, p.ennWing || (p.ennCore ? `Type ${p.ennCore}` : ""), p.instinct].filter(Boolean);

  const previewBannerHtml = state.isSharedPreview
    ? `<div class="onboarding-pill">
        <span>Shared chart preview. Your saved profile stays untouched.</span>
        <button type="button" data-action="launch-onboarding" class="btn-text-link">Create Yours &rarr;</button>
      </div>`
    : "";

  const personSwitchHtml = state.mode === "couple" && state.profileB
    ? `<div class="stack-xs">
        <div class="kicker-upper">Active Chart</div>
        <div class="seg-clean" style="width:100%;" role="group" aria-label="Switch Active Person">
          <button type="button" data-action="switch-slot" data-slot="a" class="seg-clean-btn ${state.activeSlot === "a" ? "active" : ""}" style="flex:1;">
            ${escHtml(state.profileA.name)}
          </button>
          <button type="button" data-action="switch-slot" data-slot="b" class="seg-clean-btn ${state.activeSlot === "b" ? "active" : ""}" style="flex:1;">
            ${escHtml(state.profileB.name)}
          </button>
        </div>
      </div>`
    : "";

  const savedRosterHtml = (state.savedPeople || []).length > 0
    ? `<div class="stack-xs">
        <div class="flex-between">
          <div class="kicker-upper">Saved People</div>
          <button type="button" data-action="add-roster-person" class="btn-text-link" style="font-size:0.74rem;">+ Add</button>
        </div>
        <div class="roster-chip-wrap">
          ${state.savedPeople.map(person => {
            const active = state.mode === "couple" && state.activePersonId === person.id;
            const ctxLabel = RELATIONSHIP_CONTEXTS[person.relationshipContext]?.label || "Romantic";
            return `
              <button type="button" data-action="select-roster-person" data-pid="${escAttr(person.id)}"
                class="roster-chip ${active ? "active" : ""}">
                <span>${escHtml(person.input?.label || "Person")}</span>
                <span class="roster-chip-ctx">${escHtml(ctxLabel)}</span>
              </button>
            `;
          }).join("")}
        </div>
      </div>`
    : "";

  root.innerHTML = `
    <div class="popover-scrim" data-action="close-profile-popover"></div>
    <div class="profile-popover-panel stack-md" role="dialog" aria-modal="false" aria-label="Profile & Chart Controls">
      <div class="sheet-grabber" aria-hidden="true"></div>

      ${previewBannerHtml}

      <div class="flex-between" style="align-items:flex-start;">
        <div class="flex-wrap-gap" style="gap:10px;min-width:0;flex-wrap:nowrap;">
          <div class="profile-pill-avatar" style="width:36px;height:36px;font-size:0.95rem;--orb-tint:var(${orbColorVar});">${escHtml(initialChar)}</div>
          <div style="min-width:0;">
            <strong class="editorial-serif" style="font-size:1.15rem;display:block;line-height:1.2;">${escHtml(p.name)}</strong>
            <div class="meta-line" style="font-size:0.75rem;">${escHtml(p.birth)}</div>
          </div>
        </div>
        <button type="button" data-action="close-profile-popover" class="btn-icon-circle" style="width:30px;height:30px;" aria-label="Close menu">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></svg>
        </button>
      </div>

      <div class="popover-anchor-grid">
        ${anchors.map(a => `
          <button type="button" data-action="${a.action}" data-id="${a.id}" data-step="${a.id}" class="btn-quiet-sm">
            <span style="color:var(--accent);">${a.glyph}</span>
            <span>${escHtml(a.label)}</span>
          </button>
        `).join("")}
        <button type="button" data-action="set-tab" data-tab="wiring" class="btn-quiet-sm">
          <span>${typoParts.length ? escHtml(typoParts.join(" \u00B7 ")) : "Systems & Mind"}</span>
        </button>
      </div>

      <div class="divider-top stack-sm">
        <div class="stack-xs">
          <div class="kicker-upper">Mode</div>
          <div class="seg-clean" style="width:100%;" role="group" aria-label="Solo or Couple Mode">
            <button type="button" data-action="set-mode" data-mode="solo" class="seg-clean-btn ${state.mode === "solo" ? "active" : ""}" style="flex:1;">Solo</button>
            <button type="button" data-action="set-mode" data-mode="couple" class="seg-clean-btn ${state.mode === "couple" ? "active" : ""}" style="flex:1;">Two People</button>
          </div>
        </div>
        ${personSwitchHtml}
        ${savedRosterHtml}
      </div>

      <div class="divider-top flex-between">
        <div class="flex-wrap-gap" style="gap:6px;">
          <button type="button" data-action="open-modal" class="btn-primary" style="min-height:34px;padding:5px 14px;font-size:0.78rem;">
            Settings
          </button>
          <button type="button" data-action="launch-onboarding" class="btn-quiet-sm">
            Guided Setup
          </button>
        </div>
        <button type="button" data-action="copy-share" class="btn-quiet-sm" title="Copy opt-in shareable chart link">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
            <polyline points="16 6 12 2 8 6" />
            <line x1="12" y1="2" x2="12" y2="15" />
          </svg>
          <span>Share</span>
        </button>
      </div>
    </div>
  `;

  requestAnimationFrame(() => syncAllSlidingThumbs());
}

function openProfilePopover() {
  const root = document.getElementById("profilePopoverRoot");
  const btn = document.getElementById("profilePillBtn");
  if (!root || !btn) return;
  _profilePopoverOpen = true;
  renderProfilePopoverContent();
  root.setAttribute("aria-hidden", "false");
  btn.setAttribute("aria-expanded", "true");
  requestAnimationFrame(() => {
    root.classList.add("is-open");
    syncAllSlidingThumbs();
  });
}

function closeProfilePopover({ silent = false } = {}) {
  const root = document.getElementById("profilePopoverRoot");
  const btn = document.getElementById("profilePillBtn");
  if (!_profilePopoverOpen && !silent) return;
  _profilePopoverOpen = false;
  if (root) {
    root.classList.remove("is-open");
    root.setAttribute("aria-hidden", "true");
  }
  if (btn) {
    btn.setAttribute("aria-expanded", "false");
  }
}

function renderHeader() {
  const shell = document.getElementById("appShell");
  shell.setAttribute("data-theme", state.theme);
  shell.setAttribute("data-view", state.viewMode);

  const metaTheme = document.getElementById("themeColorMeta");
  if (metaTheme) {
    metaTheme.setAttribute("content", state.theme === "night" ? "#0B0C14" : "#F6F2E9");
  }

  const themeIconEl = document.getElementById("themeIcon");
  if (themeIconEl) themeIconEl.innerHTML = themeIconSvg(state.theme);

  if (state.viewMode === "onboarding" || !state.profileA) {
    closeProfilePopover({ silent: true });
    closeDetailDrawer();
    return;
  }

  const p = getActiveProfile();
  const isMagi = p.effectiveHouseSystem === "magi";
  const isTypoOnly = Boolean(p.isTypologyOnly);

  // Update minimal Profile Pill in place
  const orbColorVar = !isTypoOnly && p.items?.sun
    ? (ELEMENT_COLOR_VAR[p.items.sun.element] || "--accent")
    : "--accent";
  const initialChar = (p.name || "M").trim().slice(0, 1).toUpperCase();
  const avatarEl = document.getElementById("profilePillAvatar");
  const nameEl = document.getElementById("profilePillName");
  const tagEl = document.getElementById("profilePillTag");
  const pulseEl = document.getElementById("profilePillPulse");

  if (avatarEl) {
    avatarEl.textContent = initialChar;
    avatarEl.style.setProperty("--orb-tint", `var(${orbColorVar})`);
  }
  if (nameEl) {
    nameEl.textContent = state.mode === "couple" && state.profileB
      ? `${state.profileA.name} & ${state.profileB.name}`
      : p.name;
  }
  if (tagEl) {
    if (state.isSharedPreview) {
      tagEl.textContent = "Shared";
      tagEl.classList.remove("hidden");
    } else {
      tagEl.textContent = "";
      tagEl.classList.add("hidden");
    }
  }
  if (pulseEl) {
    pulseEl.classList.toggle("hidden", state.synthStatus !== "weaving");
  }

  const tabs = isTypoOnly
    ? [
        { id: "wiring", desktopLabel: "Portrait & Mind", mobileLabel: "Portrait" },
        { id: "synastry", desktopLabel: "Together", mobileLabel: "Together" }
      ]
    : [
        { id: "wheel", desktopLabel: "Chart", mobileLabel: "Chart" },
        { id: "wiring", desktopLabel: "Systems & Mind", mobileLabel: "Systems" },
        { id: "transits", desktopLabel: "Sky", mobileLabel: "Sky" },
        { id: "houses", desktopLabel: isMagi ? "3D Geometry" : "Houses", mobileLabel: isMagi ? "3D Geo" : "Houses" },
        { id: "synastry", desktopLabel: "Together", mobileLabel: "Together" }
      ];

  const tabSig = tabs.map(t => `${t.id}:${t.desktopLabel}`).join("|");
  const desktopNav = document.getElementById("desktopTabsNav");
  const mobileDock = document.getElementById("mobileBottomNav");

  if (tabSig !== _lastNavSig) {
    _lastNavSig = tabSig;
    if (desktopNav) {
      desktopNav.removeAttribute("data-thumb-ready");
      desktopNav.innerHTML = `<span class="nav-sliding-thumb" aria-hidden="true"></span>` + tabs
        .map(t => `
          <button type="button" data-action="set-tab" data-tab="${t.id}" class="nav-pill-btn ${state.tab === t.id ? "active" : ""}" aria-current="${state.tab === t.id ? "page" : "false"}">
            ${navTabIconSvg(t.id)}
            <span>${escHtml(t.desktopLabel)}</span>
          </button>
        `)
        .join("");
    }
    if (mobileDock) {
      mobileDock.removeAttribute("data-thumb-ready");
      mobileDock.innerHTML = `<span class="dock-sliding-thumb" aria-hidden="true"></span>` + tabs
        .map(t => `
          <button type="button" data-action="set-tab" data-tab="${t.id}" class="dock-tab-btn ${state.tab === t.id ? "active" : ""}" aria-current="${state.tab === t.id ? "page" : "false"}">
            ${navTabIconSvg(t.id)}
            <span class="dock-tab-label">${escHtml(t.mobileLabel)}</span>
          </button>
        `)
        .join("");
    }
  } else {
    if (desktopNav) {
      desktopNav.querySelectorAll(".nav-pill-btn").forEach(btn => {
        const active = btn.getAttribute("data-tab") === state.tab;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-current", active ? "page" : "false");
      });
    }
    if (mobileDock) {
      mobileDock.querySelectorAll(".dock-tab-btn").forEach(btn => {
        const active = btn.getAttribute("data-tab") === state.tab;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-current", active ? "page" : "false");
      });
    }
  }

  if (_profilePopoverOpen) {
    renderProfilePopoverContent();
  }
}

// ============================================================================
// Tab 1: Chart (Interactive Wheel + Concise Whole Picture + Focused Placement)
// ============================================================================

function renderWheelOptionsContent(profile, isMagi) {
  const aspectBtns = [
    { id: "patterns", label: "Key" },
    { id: "all", label: "All" },
    { id: "selected", label: "Selected" },
    { id: "hide", label: "Off" }
  ];

  return `
    <div class="tonal-surface stack-md" style="padding:16px 18px;">
      <div class="stack-xs">
        <div class="kicker-upper">Aspect Lines</div>
        <div class="seg-clean">
          ${aspectBtns.map(b => `
            <button type="button" data-action="aspect-filter" data-filter="${b.id}"
              class="seg-clean-btn ${state.aspectFilter === b.id ? "active" : ""}">
              ${b.label}
            </button>
          `).join("")}
        </div>
      </div>

      ${renderGridDrawer({
        id: "wheel-sys-guide",
        title: "How Placidus, Whole-Sign & Magi Differ",
        bodyHtml: `<div class="stack-xs" style="color:var(--ink-muted);font-size:0.82rem;line-height:1.55;">
          <div><strong style="color:var(--ink);">Placidus:</strong> Uneven houses weighted by birth latitude and season (so an early degree sign can sit inside the neighboring house).</div>
          <div><strong style="color:var(--ink);">Whole-Sign:</strong> Clean 30\u00B0 slices matching each zodiac sign one for one.</div>
          <div><strong style="color:var(--ink);">Magi:</strong> House-free 3\u00B0 geometry, north-south Declinations, Sun-centered Helio positions, and Chiron links.</div>
        </div>`
      })}

      ${renderGridDrawer({
        id: "wheel-symbol-key",
        title: "Symbol & Chord Color Key",
        bodyHtml: `<div class="stack-xs">
          <div class="cards-grid-2" style="gap:4px 10px;color:var(--ink-muted);font-size:0.76rem;">
            <span>\u2609\uFE0E Sun \u00B7 Purpose</span><span>\u2295\uFE0E Earth \u00B7 Helio Base</span>
            <span>\u263D\uFE0E Moon \u00B7 Instincts</span><span>\u263F\uFE0E Mercury \u00B7 Speech</span>
            <span>\u2640\uFE0E Venus \u00B7 Taste</span><span>\u2642\uFE0E Mars \u00B7 Drive</span>
            <span>\u2643\uFE0E Jupiter \u00B7 Reach</span><span>\u2644\uFE0E Saturn \u00B7 Standards</span>
            <span>\u2645\uFE0E Uranus \u00B7 Autonomy</span><span>\u2646\uFE0E Neptune \u00B7 Vision</span>
            <span>\u2647\uFE0E Pluto \u00B7 Depth</span><span>\u26B7\uFE0E Chiron \u00B7 Wisdom</span>
          </div>
          <div class="flex-wrap-gap" style="margin-top:8px;font-size:0.74rem;color:var(--ink-muted);">
            <span style="color:var(--aspect-conj);">Gold: 0\u00B0</span>
            <span style="color:var(--aspect-trine);">Green: 120\u00B0</span>
            <span style="color:var(--aspect-sex);">Blue: 60\u00B0</span>
            <span style="color:var(--aspect-sq);">Amber: 90\u00B0</span>
            <span style="color:var(--aspect-opp);">Coral: 180\u00B0</span>
            ${isMagi ? `<span style="color:var(--water);">Violet: 150\u00B0</span>` : ""}
          </div>
        </div>`
      })}
    </div>
  `;
}

function buildWheelPickerMarkup(profile, selected) {
  const isMagi = profile.effectiveHouseSystem === "magi";
  const isHelio = isMagi && state.magiFrame === "helio";
  const activeItemsMap = isHelio ? profile.helioItems : profile.items;
  const planetPickerIds = isHelio
    ? HELIO_BODY_IDS
    : isMagi || profile.timeUnknown
      ? GEO_BODY_IDS
      : [...PLANET_IDS, "asc", "mc"];

  const activePolys = isMagi
    ? (isHelio ? profile.magi?.helioPolygons || [] : profile.magi?.geoPolygons || [])
    : profile.patterns || [];

  const pickerTabsHtml = isMagi
    ? `<div class="seg-clean" style="width:100%;">
        <button type="button" data-action="picker-group" data-group="planets" class="seg-clean-btn ${state.pickerGroup === "planets" ? "active" : ""}" style="flex:1;">${isHelio ? "Helio (10)" : "Placements (11)"}</button>
        <button type="button" data-action="picker-group" data-group="patterns" class="seg-clean-btn ${state.pickerGroup === "patterns" ? "active" : ""}" style="flex:1;">Polygons (${activePolys.length})</button>
      </div>`
    : `<div class="seg-clean" style="width:100%;">
        <button type="button" data-action="picker-group" data-group="planets" class="seg-clean-btn ${state.pickerGroup === "planets" ? "active" : ""}" style="flex:1;">Placements</button>
        <button type="button" data-action="picker-group" data-group="houses" class="seg-clean-btn ${state.pickerGroup === "houses" ? "active" : ""}" style="flex:1;">Houses</button>
        <button type="button" data-action="picker-group" data-group="patterns" class="seg-clean-btn ${state.pickerGroup === "patterns" ? "active" : ""}" style="flex:1;">Patterns</button>
      </div>`;

  let mobileChipsHtml = "";
  let desktopRowsHtml = "";

  if (state.pickerGroup === "planets") {
    mobileChipsHtml = planetPickerIds.map(pid => {
      const obj = activeItemsMap[pid];
      if (!obj) return "";
      const active = selected?.id === pid;
      const shortName = pid === "asc" ? "Rising" : pid === "mc" ? "Midheaven" : obj.name;
      return `
        <button type="button" data-action="select-item" data-id="${pid}" class="placement-chip ${active ? "active" : ""}">
          <span>${obj.glyph}</span>
          <span>${escHtml(shortName)}</span>
          <span class="placement-chip-sub">${escHtml(obj.signName)}</span>
        </button>
      `;
    }).join("");

    desktopRowsHtml = `
      <div class="placement-index">
        ${planetPickerIds.map(pid => {
          const obj = activeItemsMap[pid];
          if (!obj) return "";
          const active = selected?.id === pid;
          const shortName = pid === "asc" ? "Rising" : pid === "mc" ? "Midheaven" : obj.name;
          const degShort = `${Math.floor(obj.lon % 30)}\u00B0 ${obj.signName}`;
          const rightCoord = isHelio
            ? `${degShort} (${obj.hlatLabel})`
            : isMagi
              ? `${degShort} (${obj.decLabel})`
              : `${degShort}${obj.house ? ` \u00B7 House ${obj.house}` : ""}`;
          return `
            <button type="button" data-action="select-item" data-id="${pid}" class="placement-row ${active ? "active" : ""}">
              <span>${obj.glyph} ${escHtml(shortName)}${obj.rx ? " <small style='color:var(--fire);'>Rx</small>" : ""}</span>
              <span class="placement-coord">${escHtml(rightCoord)}</span>
            </button>
          `;
        }).join("")}
      </div>
    `;
  } else if (state.pickerGroup === "houses" && !isMagi) {
    mobileChipsHtml = profile.houses.map(h => {
      const active = selected?.id === h.id;
      return `
        <button type="button" data-action="select-item" data-id="${h.id}" class="placement-chip ${active ? "active" : ""}">
          <span>${escHtml(h.name)}</span>
          <span class="placement-chip-sub">${escHtml(h.shortLabel)}</span>
        </button>
      `;
    }).join("");

    desktopRowsHtml = `
      <div class="placement-index">
        ${profile.houses.map(h => {
          const active = selected?.id === h.id;
          const occLabel = h.occupants.length
            ? h.occupants.map(oid => profile.items[oid]?.name).filter(Boolean).join(", ")
            : h.cuspSign;
          return `
            <button type="button" data-action="select-item" data-id="${h.id}" class="placement-row ${active ? "active" : ""}">
              <span>${escHtml(h.name)} \u00B7 ${escHtml(h.shortLabel)}</span>
              <span class="placement-coord">${escHtml(occLabel)}</span>
            </button>
          `;
        }).join("")}
      </div>
    `;
  } else {
    mobileChipsHtml = activePolys.length
      ? activePolys.map(pat => {
          const active = selected?.id === pat.id;
          return `
            <button type="button" data-action="select-item" data-id="${pat.id}" class="placement-chip ${active ? "active" : ""}">
              <span>${pat.glyph || "\u25B3\uFE0E"}</span>
              <span>${escHtml(pat.name)}</span>
            </button>
          `;
        }).join("")
      : `<div class="quiet-note" style="font-size:0.8rem;">No symmetrical polygons within strict 3\u00B0 orb in this frame.</div>`;

    desktopRowsHtml = activePolys.length
      ? `<div class="placement-index">
          ${activePolys.map(pat => {
            const active = selected?.id === pat.id;
            return `
              <button type="button" data-action="select-item" data-id="${pat.id}" class="placement-row ${active ? "active" : ""}">
                <span>${pat.glyph || "\u25B3\uFE0E"} ${escHtml(pat.name)}</span>
                <span class="placement-coord">${escHtml(pat.shortRole)}</span>
              </button>
            `;
          }).join("")}
        </div>`
      : `<div class="quiet-note" style="font-size:0.8rem;">No symmetrical polygons within strict 3\u00B0 orb in this frame.</div>`;
  }

  return `
    ${pickerTabsHtml}
    <div id="mobilePlacementStrip" class="mobile-placement-strip" role="list">${mobileChipsHtml}</div>
    <div id="desktopPlacementList" class="desktop-placement-list">${desktopRowsHtml}</div>
  `;
}

function renderWholePictureStrip(profile) {
  const isMagi = profile.effectiveHouseSystem === "magi";
  const interp = txt => escHtml(canonicalInterp(txt));
  const lead = (profile.overviewPortrait || [])[0] || "";
  const braidChips = (profile.multisystem?.braidCards || []).slice(0, 2);
  if (!lead) return `<div id="overviewPortraitMount" class="overview-order"></div>`;

  return `
    <section id="overviewPortraitMount" class="whole-picture-strip overview-order stack-sm">
      <div class="flex-between">
        <div class="kicker-upper" style="color:var(--accent);">Whole Picture</div>
        <span class="tag-badge">${isMagi ? "Magi 3D & Helio" : escHtml(profile.effectiveHouseSystem)}</span>
      </div>
      <div class="reading-prose" style="font-size:0.96rem;">
        <p>${interp(lead)}</p>
      </div>
      <div class="flex-between">
        <div class="flex-wrap-gap">
          ${braidChips.map(b => `<span class="tag-badge tag-accent">${escHtml(b.title)}</span>`).join("")}
        </div>
        <button type="button" data-action="open-whole-portrait-drawer" class="btn-text-link" style="font-size:0.8rem;">
          Read full portrait &rarr;
        </button>
      </div>
    </section>
  `;
}

function openWholePortraitDrawer(triggerEl) {
  const profile = getActiveProfile();
  const isMagi = profile.effectiveHouseSystem === "magi";
  const interp = txt => escHtml(canonicalInterp(txt));
  const bodyHtml = `
    ${isMagi && profile.magi?.moonApproxNote
      ? `<div class="quiet-note">${escHtml(profile.magi.moonApproxNote)}</div>`
      : ""}
    <div class="reading-prose">
      ${(profile.overviewPortrait || []).map(pr => `<p>${interp(pr)}</p>`).join("")}
    </div>
    ${(profile.multisystem?.braidCards || []).length
      ? `<div class="hairline-section stack-sm">
          <div class="kicker-upper" style="color:var(--accent);">Integration Themes</div>
          ${profile.multisystem.braidCards.map(b => `
            <div class="chapter-row stack-xs">
              <strong class="editorial-serif" style="font-size:1.06rem;">${escHtml(b.title)}</strong>
              <p style="margin:0;font-size:0.92rem;line-height:1.58;color:var(--ink-muted);">${interp(b.body)}</p>
            </div>
          `).join("")}
        </div>`
      : ""}
  `;
  openDetailDrawer({
    kicker: isMagi ? "Magi 3D & Helio" : `${profile.effectiveHouseSystem} Portrait`,
    title: `${profile.name}'s Whole Picture`,
    metaHtml: escHtml(profile.birth),
    bodyHtml,
    footerHtml: `<button type="button" data-action="jump-to-wiring-from-drawer" class="btn-quiet-sm">Explore Systems &amp; Mind &rarr;</button>`,
    triggerEl
  });
}

function renderWheelTab(profile) {
  const isMagi = profile.effectiveHouseSystem === "magi";
  const isHelio = isMagi && state.magiFrame === "helio";
  const selected = resolveSelectedItem(profile, state.selectedId);
  _lastPickerSig = `${profile.id}:${profile.effectiveHouseSystem}:${state.magiFrame}:${state.pickerGroup}`;

  const sysOptions = profile.timeUnknown
    ? [
        { id: "placidus", label: "Solar", active: !isMagi },
        { id: "magi", label: "Magi", active: isMagi }
      ]
    : [
        { id: "placidus", label: "Placidus", active: profile.effectiveHouseSystem === "placidus" },
        { id: "whole-sign", label: "Whole-Sign", active: profile.effectiveHouseSystem === "whole-sign" },
        { id: "magi", label: "Magi", active: isMagi }
      ];

  return `
    <div class="wheel-layout">
      <aside id="wheelColumn" class="sticky-col almanac-card pad-card stack-md">
        <div class="wheel-topbar">
          <div class="seg-clean" role="group" aria-label="Chart System">
            ${sysOptions.map(opt => `
              <button type="button" data-action="set-chart-system" data-sys="${opt.id}"
                class="seg-clean-btn ${opt.active ? "active" : ""}">
                ${escHtml(opt.label)}
              </button>
            `).join("")}
          </div>

          <div class="flex-wrap-gap" style="gap:6px;">
            ${isMagi
              ? `<div class="seg-clean" role="group" aria-label="Geocentric or Heliocentric Frame">
                  <button type="button" data-action="set-magi-frame" data-frame="geo" class="seg-clean-btn ${!isHelio ? "active" : ""}">Geo</button>
                  <button type="button" data-action="set-magi-frame" data-frame="helio" class="seg-clean-btn ${isHelio ? "active" : ""}">Helio</button>
                </div>`
              : ""}
            <button type="button" data-action="toggle-wheel-options" class="btn-quiet-sm" aria-expanded="${state.showWheelOptions ? "true" : "false"}">
              Options ${state.showWheelOptions ? "\u25B4" : "\u25BE"}
            </button>
          </div>
        </div>

        <div id="wheelOptionsDrawer" class="grid-drawer ${state.showWheelOptions ? "is-open" : ""}" style="border-top:none;">
          <div class="grid-drawer-body">
            <div class="grid-drawer-inner">
              <div id="wheelOptionsMount" style="padding-bottom:6px;">${renderWheelOptionsContent(profile, isMagi)}</div>
            </div>
          </div>
        </div>

        <div id="wheelStage" style="position:relative;">
          <div id="wheelStageMount">${renderNatalWheelSVG(profile, { selected, aspectFilter: state.aspectFilter, magiFrame: state.magiFrame })}</div>
          <div id="wheelTooltip" class="wheel-tooltip" aria-hidden="true"></div>
        </div>

        <div id="wheelPickerMount" class="divider-top stack-sm">
          ${buildWheelPickerMarkup(profile, selected)}
        </div>
      </aside>

      <div class="readings-column">
        ${renderWholePictureStrip(profile)}
        <div id="inspectorMount" class="inspector-order">${renderInspector(profile, selected)}</div>
      </div>
    </div>
  `;
}

function updateWheelSelectionInPlace() {
  if (state.tab !== "wheel") {
    renderAll();
    return;
  }
  const profile = getActiveProfile();
  const selected = resolveSelectedItem(profile, state.selectedId);
  const wheelMount = document.getElementById("wheelStageMount");
  const pickerMount = document.getElementById("wheelPickerMount");
  const inspectorMount = document.getElementById("inspectorMount");
  const optsDrawer = document.getElementById("wheelOptionsDrawer");
  const optsMount = document.getElementById("wheelOptionsMount");
  const optsBtn = document.querySelector("[data-action='toggle-wheel-options']");

  if (!wheelMount || !pickerMount || !inspectorMount) {
    renderAll();
    return;
  }

  wheelMount.innerHTML = renderNatalWheelSVG(profile, {
    selected,
    aspectFilter: state.aspectFilter,
    magiFrame: state.magiFrame
  });

  const nextPickerSig = `${profile.id}:${profile.effectiveHouseSystem}:${state.magiFrame}:${state.pickerGroup}`;
  if (nextPickerSig !== _lastPickerSig) {
    _lastPickerSig = nextPickerSig;
    pickerMount.innerHTML = buildWheelPickerMarkup(profile, selected);
  } else {
    pickerMount.querySelectorAll(".placement-chip, .placement-row").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-id") === selected?.id);
    });
  }

  if (optsDrawer) {
    optsDrawer.classList.toggle("is-open", Boolean(state.showWheelOptions));
  }
  if (optsBtn) {
    optsBtn.textContent = `Options ${state.showWheelOptions ? "\u25B4" : "\u25BE"}`;
    optsBtn.setAttribute("aria-expanded", state.showWheelOptions ? "true" : "false");
  }
  if (optsMount && state.showWheelOptions) {
    optsMount.innerHTML = renderWheelOptionsContent(profile, profile.effectiveHouseSystem === "magi");
  }

  swapWithCrossfade(inspectorMount, renderInspector(profile, selected));

  const activeChip = pickerMount.querySelector(".placement-chip.active");
  if (activeChip && typeof activeChip.scrollIntoView === "function") {
    activeChip.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", inline: "center", block: "nearest" });
  }
  attachWheelTooltips();
  requestAnimationFrame(() => syncAllSlidingThumbs());
}

function renderInspector(profile, selected) {
  if (!selected) return "";
  const other = getOtherProfile();
  const selfName = profile.name;
  const isMagi = profile.effectiveHouseSystem === "magi";
  const isHelio = isMagi && state.magiFrame === "helio";
  const itemsPool = isHelio ? profile.helioItems : profile.items;
  const interp = txt => escHtml(canonicalInterp(txt));

  const itemAspects = selected.kind === "planet"
    ? (isMagi
        ? (isHelio ? profile.magi?.helioAspects || [] : profile.magi?.geoAspects || [])
        : profile.aspects || []
      ).filter(a => a.a === selected.id || a.b === selected.id)
    : [];

  const decLinks = isMagi && !isHelio && selected.kind === "planet"
    ? (profile.magi?.decAspects || []).filter(d => d.a === selected.id || d.b === selected.id)
    : [];

  let kickerText = "";
  let metaLineHtml = "";
  let whatItMeans = "";

  if (selected.kind === "planet" || selected.kind === "angle") {
    kickerText = `${isHelio ? "Sun-Centered Placement" : selected.kind === "angle" ? "Chart Angle" : "Planetary Placement"} \u00B7 ${selected.shortRole}`;
    whatItMeans = escHtml(selected.roleHint);

    if (isMagi) {
      const vertText = isHelio
        ? `Orbital Lat ${selected.hlatLabel}`
        : `Declination ${selected.decLabel}${selected.isOutOfBounds ? " (Out of Bounds)" : ""}`;
      metaLineHtml = `
        <span>${escHtml(selected.signLabel)}</span>
        <span> \u00B7 </span>
        <button type="button" data-action="set-tab" data-tab="houses" class="inline-anchor-btn" style="font-size:0.84rem;">${escHtml(vertText)}</button>
        <span> \u00B7 ${escHtml(selected.element)} ${escHtml(selected.modality)}</span>
      `;
    } else {
      const houseObj = profile.houses.find(h => h.num === selected.house) || profile.houses[0];
      metaLineHtml = `
        <span>${escHtml(selected.signLabel)}</span>
        ${houseObj ? `<span> \u00B7 </span><button type="button" data-action="select-item" data-id="${houseObj.id}" class="inline-anchor-btn" style="font-size:0.84rem;">${escHtml(houseObj.name)} (${escHtml(houseObj.shortLabel)})</button>` : ""}
        <span> \u00B7 ${escHtml(selected.element)} ${escHtml(selected.modality)}</span>
      `;
    }
  } else if (selected.kind === "house") {
    const rulerItem = profile.items[selected.ruler] || profile.items.sun;
    kickerText = `House Arena \u00B7 ${selected.shortLabel}`;
    whatItMeans = escHtml(selected.arena);
    const occLinks = selected.occupants.length
      ? selected.occupants.map(oid => {
          const o = profile.items[oid];
          return `<button type="button" data-action="select-item" data-id="${o.id}" class="inline-anchor-btn" style="font-size:0.84rem;">${o.glyph} ${escHtml(o.name)}</button>`;
        }).join(", ")
      : "No planets inside";
    metaLineHtml = `
      <span>Sign: ${escHtml(selected.cuspSign)}</span>
      <span> \u00B7 Ruler: </span>
      <button type="button" data-action="select-item" data-id="${rulerItem.id}" class="inline-anchor-btn" style="font-size:0.84rem;">${rulerItem.glyph} ${escHtml(rulerItem.name)}</button>
      <span> \u00B7 ${occLinks}</span>
    `;
  } else if (selected.kind === "pattern") {
    kickerText = isMagi ? "Symmetrical Polygon" : "Signature Geometry";
    whatItMeans = escHtml(selected.roleHint || "");
    const nodeBtns = (selected.nodes || []).map(nid => {
      const n = itemsPool[nid] || profile.items[nid];
      if (!n) return "";
      return `<button type="button" data-action="select-item" data-id="${n.id}" class="inline-anchor-btn" style="font-size:0.84rem;">${n.glyph} ${escHtml(n.name)}</button>`;
    }).filter(Boolean).join(" \u00B7 ");
    metaLineHtml = `<span>${escHtml(selected.subtitle)}</span>${nodeBtns ? `<div style="margin-top:4px;">Inspect corner: ${nodeBtns}</div>` : ""}`;
  }

  const headerTitle = selected.kind === "house"
    ? `${selected.name}: ${selected.title}`
    : `${selected.glyph || ""} ${selected.name}${selected.signName && selected.kind !== "angle" ? ` in ${selected.signName}` : ""}`;

  const mbtiTitle = profile.mbti ? `Thinking & Attention (${profile.mbti})` : "Thinking & Attention";
  const ennTitle = profile.ennCore
    ? `Core Drive (Enneagram ${profile.ennWing || `Type ${profile.ennCore}`}${profile.instinct ? ` \u00B7 ${profile.instinct}` : ""})`
    : "Core Motivation";

  const mbtiGuideLink = profile.mbti && MBTI_TYPES[profile.mbti]
    ? `<div style="margin-top:10px;">
        <button type="button" data-action="jump-fn-guide" data-fn="${escAttr(MBTI_TYPES[profile.mbti].stack[0])}" class="btn-text-link" style="font-size:0.8rem;">
          Explore ${escHtml(MBTI_TYPES[profile.mbti].stack.slice(0, 2).join(" / "))} in 8-Function Guide &rarr;
        </button>
      </div>`
    : "";

  const linksGridHtml = (itemAspects.length || decLinks.length)
    ? `<div class="links-list">
        ${itemAspects.map(asp => {
          const targetId = asp.a === selected.id ? asp.b : asp.a;
          const targetObj = itemsPool[targetId];
          if (!targetObj) return "";
          const meta = isMagi ? (MAGI_ASPECT_META[asp.type] || QUINCUNX_HINT) : (ASPECT_META[asp.type] || QUINCUNX_HINT);
          return `
            <button type="button" data-action="select-item" data-id="${targetObj.id}" class="link-row-btn">
              <span style="font-size:0.84rem;font-weight:500;">${escHtml(asp.type)} ${targetObj.glyph} ${escHtml(targetObj.name)}</span>
              <span style="font-size:0.75rem;color:var(${meta.colorVar});font-variant-numeric:tabular-nums;">${asp.isExactPrecision ? "Exact \u00B7 " : "within "}${escHtml(asp.orbText)}</span>
            </button>
          `;
        }).join("")}
        ${decLinks.map(dl => {
          const targetId = dl.a === selected.id ? dl.b : dl.a;
          const targetObj = profile.items[targetId];
          if (!targetObj) return "";
          return `
            <button type="button" data-action="select-item" data-id="${targetObj.id}" class="link-row-btn">
              <span style="font-size:0.84rem;font-weight:500;">${escHtml(dl.type)} ${targetObj.glyph} ${escHtml(targetObj.name)}</span>
              <span style="font-size:0.75rem;color:var(--air);font-variant-numeric:tabular-nums;">Sky Lat within ${escHtml(dl.orbText)}</span>
            </button>
          `;
        }).join("")}
      </div>`
    : "";

  let partnerMirrorHtml = "";
  if (state.mode === "couple" && other && selected.partnerMirror) {
    const otherSlot = state.activeSlot === "a" ? "b" : "a";
    const otherPool = isHelio ? other.helioItems : other.items;
    const mirrorTargetId = selected.kind === "pattern"
      ? (other.patterns?.[0]?.id || (isHelio ? "earth" : "sun"))
      : (otherPool?.[selected.id] ? selected.id : (isHelio ? "earth" : "sun"));
    const mirrorLabel = selected.kind === "pattern"
      ? `${other.name}'s Geometry`
      : `${other.name}'s ${selected.name}`;

    partnerMirrorHtml = `
      <section class="hairline-section stack-sm">
        <div class="flex-between">
          <h3 class="editorial-serif" style="margin:0;font-size:1.1rem;">Between ${escHtml(selfName)} &amp; ${escHtml(other.name)}</h3>
          <button type="button" data-action="switch-to-item" data-slot="${otherSlot}" data-id="${mirrorTargetId}" class="btn-text-link" style="font-size:0.8rem;">
            See ${escHtml(mirrorLabel)} &rarr;
          </button>
        </div>
        <div class="reading-prose"><p>${interp(selected.partnerMirror)}</p></div>
      </section>
    `;
  }

  return `
    <article id="inspectorCard" class="reading-sheet">
      <header class="stack-sm divider-bottom">
        <div class="kicker-upper" style="color:var(--accent);">${escHtml(kickerText)}</div>
        <h2 class="editorial-serif" style="margin:0;font-size:1.68rem;font-weight:600;">${escHtml(headerTitle)}</h2>
        <div class="meta-line">${metaLineHtml}</div>
        <p class="lead-summary">${interp(selected.summary || selected.arena || "")}</p>
        <div class="quiet-note" style="margin-top:6px;">${whatItMeans}</div>
      </header>

      <section class="stack-sm" style="margin-top:18px;">
        <h3 class="editorial-serif" style="margin:0;font-size:1.14rem;">In Everyday Life</h3>
        <div class="reading-prose">
          ${(selected.astro || []).map(para => `<p>${interp(para)}</p>`).join("")}
        </div>
      </section>

      ${(selected.mbti || []).length
        ? renderGridDrawer({
            id: "ins-mbti",
            title: mbtiTitle,
            bodyHtml: `<div class="reading-prose">${selected.mbti.map(para => `<p>${interp(para)}</p>`).join("")}</div>${mbtiGuideLink}`,
            open: true
          })
        : ""}

      ${(selected.enneagram || []).length
        ? renderGridDrawer({
            id: "ins-enn",
            title: ennTitle,
            bodyHtml: `<div class="reading-prose">${selected.enneagram.map(para => `<p>${interp(para)}</p>`).join("")}</div>`,
            open: true
          })
        : ""}

      ${linksGridHtml
        ? renderGridDrawer({
            id: "ins-links",
            title: "Connected Placements",
            badge: `${itemAspects.length + decLinks.length}`,
            bodyHtml: linksGridHtml,
            open: itemAspects.length + decLinks.length <= 4
          })
        : ""}

      ${partnerMirrorHtml}
    </article>
  `;
}

// ============================================================================
// Tab 2: Systems & Mind (Whole-Person Portrait + Tactile Trait Explorer + Progressive Drawers)
// ============================================================================

const TRAIT_DOT_COLOR = {
  "Birth Sky": "var(--accent)",
  "Myers-Briggs Mind": "var(--air)",
  "Enneagram Drive": "var(--fire)",
  "Everyday Priorities": "var(--earth)"
};

function buildSelfPresets(traits) {
  const presets = [];
  const findKey = k => traits.find(t => t.key === k);
  const candidates = [
    { label: "Sun \u00D7 Lead Habit", a: "sky:sun", b: "mbti:lead" },
    { label: "Moon \u00D7 Core Drive", a: "sky:moon", b: "enn:core" },
    { label: "Lead Habit \u00D7 Priorities", a: "mbti:lead", b: "inst:stack" },
    { label: "Mercury \u00D7 Second Habit", a: "sky:mercury", b: "mbti:aux" }
  ];
  for (const c of candidates) {
    if (findKey(c.a) && findKey(c.b)) presets.push(c);
  }
  return presets;
}

function renderSelfCrossResultHtml(profile) {
  const res = computeSelfLayerCrossRef(profile, state.selfCrossKeyA, state.selfCrossKeyB);
  if (!res) return "";
  return `
    <div class="crossref-result-box stack-sm">
      <div class="flex-between">
        <strong class="editorial-serif" style="font-size:1.16rem;">${escHtml(res.headline)}</strong>
        <span class="tag-badge tag-accent">${escHtml(res.badge)}</span>
      </div>
      <div class="reading-prose" style="font-size:0.96rem;">
        ${res.paragraphs.map(p => `<p>${escHtml(p)}</p>`).join("")}
      </div>
    </div>
  `;
}

function openHabitDetailDrawer(idx, triggerEl) {
  const profile = getActiveProfile();
  const h = (profile.habitMap || [])[idx];
  if (!h) return;
  const isTypoOnly = Boolean(profile.isTypologyOnly);
  const bodyHtml = `
    <p class="lead-summary">"${escHtml(h.coreQuestion)}"</p>
    <div class="reading-prose"><p>${escHtml(h.body)}</p></div>
    <div class="quiet-note">${escHtml(h.astroLink)}</div>
  `;
  const footerHtml = h.selectId && !isTypoOnly
    ? `<button type="button" data-action="inspect-item-from-drawer" data-id="${escAttr(h.selectId)}" class="btn-primary">See on Chart Wheel &rarr;</button>`
    : `<button type="button" data-action="open-fn-from-drawer" data-fn="${escAttr(h.fnCode)}" class="btn-quiet-sm">Read ${escHtml(h.fnCode)} Reference &rarr;</button>`;

  openDetailDrawer({
    kicker: `0${idx + 1} \u00B7 ${h.roleLabel}`,
    title: `${h.fnCode} \u00B7 ${h.fnName}`,
    metaHtml: `${escHtml(profile.mbti || "")} Everyday Habit`,
    bodyHtml,
    footerHtml,
    triggerEl
  });
}

function openFnGuideDrawer(fnCode, triggerEl) {
  const fn = FUNCTION_META[fnCode];
  if (!fn) return;
  const pair = FUNCTION_PAIRS_GUIDE.find(p => p.left === fnCode || p.right === fnCode);
  const oppCode = pair ? (pair.left === fnCode ? pair.right : pair.left) : "";
  const oppFn = oppCode ? FUNCTION_META[oppCode] : null;

  const bodyHtml = `
    <p class="lead-summary">"${escHtml(fn.coreQuestion)}"</p>
    <div class="reading-prose">
      <p>${escHtml(fn.everyday)}</p>
    </div>
    <div class="quiet-note">
      <strong style="color:var(--ink);">Under stress:</strong> ${escHtml(fn.underStress)}
    </div>
    ${oppFn
      ? `<div class="hairline-section stack-xs">
          <div class="kicker-upper">Paired Counterweight</div>
          <strong style="font-size:0.95rem;">${escHtml(oppFn.code)} \u00B7 ${escHtml(oppFn.name)}</strong>
          <p class="subtitle-muted" style="margin:0;">${escHtml(pair.takeaway)}</p>
        </div>`
      : ""}
  `;
  openDetailDrawer({
    kicker: `Cognitive Function \u00B7 ${fn.shortTag}`,
    title: `${fn.code} \u00B7 ${fn.name}`,
    bodyHtml,
    footerHtml: oppFn
      ? `<button type="button" data-action="jump-fn-guide" data-fn="${escAttr(oppFn.code)}" class="btn-quiet-sm">Compare ${escHtml(oppFn.code)} &rarr;</button>`
      : "",
    triggerEl
  });
}

function renderWiringTab(profile) {
  const interp = txt => escHtml(canonicalInterp(txt));
  const ms = profile.multisystem;
  const cards = profile.wiringCards || [];
  const habitMap = profile.habitMap || [];
  const traits = listProfileActiveTraits(profile);
  const hasTwoTraits = traits.length >= 2;
  const isTypoOnly = Boolean(profile.isTypologyOnly);
  const selfPresets = hasTwoTraits ? buildSelfPresets(traits) : [];

  const wholePortraitHtml = isTypoOnly && (profile.overviewPortrait || []).length
    ? `<section class="editorial-hero stack-sm">
        <div class="kicker-upper" style="color:var(--accent);">Personality &amp; Motivation Portrait</div>
        <h2 class="editorial-title-lg editorial-serif">${escHtml(profile.name)}</h2>
        <div class="reading-prose" style="margin-top:8px;">
          ${profile.overviewPortrait.map(pr => `<p>${interp(pr)}</p>`).join("")}
        </div>
      </section>`
    : "";

  const braidSectionHtml = ms?.braidCards?.length
    ? `<section class="editorial-canvas-band stack-md">
        <div class="flex-between">
          <div>
            <div class="kicker-upper" style="color:var(--accent);">Whole-Person Portrait</div>
            <h2 class="editorial-title-lg editorial-serif">How Your Systems Work Together</h2>
          </div>
          <span class="tag-badge">${ms.activePillars.length} Active ${ms.activePillars.length === 1 ? "Layer" : "Layers"}</span>
        </div>

        <div class="cards-grid-2">
          ${ms.braidCards.map((b, i) => `
            <div class="tonal-surface stagger-item stack-xs" style="--stagger-i:${Math.min(i, 6)};">
              <div class="flex-between">
                <strong class="editorial-serif" style="font-size:1.1rem;">${escHtml(b.title)}</strong>
                <span class="tag-badge ${b.kind === "contrast" ? "tag-accent" : ""}">${escHtml(b.badge)}</span>
              </div>
              <div class="flex-wrap-gap" style="gap:5px;">
                ${(b.systemPills || []).map(sp => `<span class="meta-line" style="font-size:0.72rem;padding:2px 8px;border-radius:9999px;background:var(--surface-solid);">${escHtml(sp)}</span>`).join("")}
              </div>
              <div class="reading-prose" style="font-size:0.94rem;"><p>${interp(b.body)}</p></div>
            </div>
          `).join("")}
        </div>
      </section>`
    : "";

  const selfExplorerHtml = hasTwoTraits
    ? `<section id="selfCrossLab" class="editorial-rule stack-md">
        <div>
          <div class="kicker-upper" style="color:var(--air);">Interactive Explorer</div>
          <h3 class="editorial-section-title editorial-serif">Explore How Any Two Traits Interact</h3>
          <p class="subtitle-muted">Tap a quick pairing or pick any two traits from your profile to see how they reinforce or balance each other.</p>
        </div>

        ${selfPresets.length
          ? `<div class="preset-chip-rail" aria-label="Quick Self Comparisons">
              ${selfPresets.map(pr => {
                const active = state.selfCrossKeyA === pr.a && state.selfCrossKeyB === pr.b;
                return `
                  <button type="button" data-action="pick-self-preset" data-ka="${escAttr(pr.a)}" data-kb="${escAttr(pr.b)}"
                    class="placement-chip ${active ? "active" : ""}">
                    ${escHtml(pr.label)}
                  </button>
                `;
              }).join("")}
            </div>`
          : ""}

        <div class="trait-explorer-grid">
          <div class="trait-rail-col">
            <div class="kicker-upper">First Trait</div>
            <div class="trait-rail" data-rail="self-a">
              ${traits.map(t => `
                <button type="button" data-action="pick-self-trait" data-side="a" data-key="${escAttr(t.key)}"
                  class="trait-pill ${state.selfCrossKeyA === t.key ? "active" : ""}">
                  <span class="trait-dot" style="--dot-col:${TRAIT_DOT_COLOR[t.group] || "var(--accent)"};"></span>
                  <span>${escHtml(t.shortPill)}</span>
                </button>
              `).join("")}
            </div>
          </div>

          <div class="trait-rail-col">
            <div class="kicker-upper">Second Trait</div>
            <div class="trait-rail" data-rail="self-b">
              ${traits.map(t => `
                <button type="button" data-action="pick-self-trait" data-side="b" data-key="${escAttr(t.key)}"
                  class="trait-pill ${state.selfCrossKeyB === t.key ? "active-b" : ""}">
                  <span class="trait-dot" style="--dot-col:${TRAIT_DOT_COLOR[t.group] || "var(--air)"};"></span>
                  <span>${escHtml(t.shortPill)}</span>
                </button>
              `).join("")}
            </div>
          </div>
        </div>

        <div id="selfCrossResultMount">${renderSelfCrossResultHtml(profile)}</div>
      </section>`
    : "";

  const habitSectionHtml = habitMap.length
    ? `<section class="editorial-rule stack-md">
        <div class="flex-between">
          <div>
            <div class="kicker-upper" style="color:var(--air);">Four Everyday Mental Habits</div>
            <h3 class="editorial-section-title editorial-serif">How Your ${escHtml(profile.mbti)} Mind Moves</h3>
          </div>
          <span class="meta-line">${escHtml(MBTI_TYPES[profile.mbti]?.stack.join(" \u00B7 ") || profile.mbti)}</span>
        </div>

        <div class="cards-grid-2">
          ${habitMap.map((h, i) => `
            <button type="button" data-action="open-habit-drawer" data-idx="${i}" class="tactile-tile stagger-item" style="--stagger-i:${Math.min(i, 6)};">
              <div class="stack-xs" style="width:100%;">
                <div class="flex-between">
                  <span class="kicker-upper" style="color:var(--accent);">0${i + 1} \u00B7 ${escHtml(h.roleLabel)}</span>
                  <span class="tag-badge">${escHtml(h.fnCode)} \u00B7 ${escHtml(h.fnName)}</span>
                </div>
                <div style="font-size:0.93rem;font-style:italic;color:var(--ink);line-height:1.45;">"${escHtml(h.coreQuestion)}"</div>
              </div>
              <span class="btn-text-link" style="font-size:0.78rem;">Read habit &rarr;</span>
            </button>
          `).join("")}
        </div>
      </section>`
    : "";

  const ennObj = profile.ennCore ? ENNEAGRAM_CORES[profile.ennCore] : null;
  const instOrder = profile.instinct && INSTINCT_STACKS[profile.instinct]
    ? (() => {
        const [dom, aux] = profile.instinct.split("/");
        const blind = ["sp", "sx", "so"].find(x => x !== dom && x !== aux) || "so";
        return { dom, aux, blind, stack: INSTINCT_STACKS[profile.instinct] };
      })()
    : null;

  const ennAndInstHtml = (ennObj || instOrder)
    ? `<section class="editorial-rule stack-md">
        <div class="${ennObj && instOrder ? "cards-grid-2" : "stack-md"}">
          ${ennObj
            ? `<div class="tonal-surface stack-sm">
                <div>
                  <div class="kicker-upper" style="color:var(--fire);">Core Drive</div>
                  <h3 class="editorial-serif" style="margin:3px 0 0;font-size:1.25rem;">${escHtml(profile.ennWing || `Type ${ennObj.num}`)} \u00B7 ${escHtml(ennObj.center)} Center</h3>
                </div>
                <p class="reading-prose" style="font-size:0.95rem;">${escHtml(ennObj.coreDrive)}</p>
                ${renderGridDrawer({
                  id: "wiring-enn-shifts",
                  title: "Wing flavor & stress/growth shifts",
                  bodyHtml: `<div class="stack-xs meta-line">
                    ${profile.ennWing && WING_HINTS[profile.ennWing] ? `<div><strong style="color:var(--ink);">Wing (${escHtml(profile.ennWing)}):</strong> ${escHtml(WING_HINTS[profile.ennWing])}</div>` : ""}
                    <div><strong style="color:var(--ink);">Under pressure:</strong> ${escHtml(ennObj.stressShift)}</div>
                    <div><strong style="color:var(--ink);">At your best:</strong> ${escHtml(ennObj.growthShift)}</div>
                    <div style="padding-top:6px;">${escHtml(SYSTEM_EXPLAINERS.enneagram.summary)}</div>
                  </div>`
                })}
              </div>`
            : ""}

          ${instOrder
            ? `<div class="tonal-surface stack-sm">
                <div>
                  <div class="kicker-upper" style="color:var(--earth);">Everyday Priorities</div>
                  <h3 class="editorial-serif" style="margin:3px 0 0;font-size:1.25rem;">${escHtml(instOrder.stack.label)}</h3>
                </div>
                <p class="reading-prose" style="font-size:0.95rem;">${escHtml(INSTINCT_DRIVE_META[instOrder.dom].leadSummary)}</p>
                ${renderGridDrawer({
                  id: "wiring-inst-details",
                  title: "Secondary focus & blind spot",
                  bodyHtml: `<div class="stack-xs meta-line">
                    <div><strong style="color:var(--ink);">2nd support (${escHtml(INSTINCT_DRIVE_META[instOrder.aux].shortName)}):</strong> ${escHtml(INSTINCT_DRIVE_META[instOrder.aux].leadSummary)}</div>
                    <div><strong style="color:var(--ink);">Blind spot (${escHtml(INSTINCT_DRIVE_META[instOrder.blind].shortName)}):</strong> ${escHtml(INSTINCT_DRIVE_META[instOrder.blind].blindTell)}</div>
                    <div style="padding-top:6px;">${escHtml(SYSTEM_EXPLAINERS.instincts.summary)}</div>
                  </div>`
                })}
              </div>`
            : ""}
        </div>
      </section>`
    : "";

  const alignmentDrawerHtml = cards.length && !isTypoOnly
    ? renderGridDrawer({
        id: "wiring-chart-alignments",
        title: "Where Motivation & Chart Line Up",
        subtitle: "Cross-links between your personality profile and natal chart",
        badge: `${cards.length}`,
        surface: true,
        bodyHtml: `<div>
          ${cards.map(c => `
            <div class="chapter-row stack-xs">
              <div class="flex-between">
                <strong class="editorial-serif" style="font-size:1.08rem;">${interp(c.title)}</strong>
                <span class="meta-line" style="font-size:0.78rem;">${interp(c.astroLink)}</span>
              </div>
              <div class="reading-prose" style="font-size:0.94rem;"><p>${interp(c.detail)}</p></div>
              <div class="flex-wrap-gap" style="gap:14px;">
                ${c.selectId ? `<button type="button" data-action="inspect-item" data-id="${escAttr(c.selectId)}" class="btn-text-link" style="font-size:0.79rem;">See on chart &rarr;</button>` : ""}
                ${(c.fnCodes || []).map(fc => `
                  <button type="button" data-action="jump-fn-guide" data-fn="${escAttr(fc)}" class="btn-text-link" style="font-size:0.79rem;color:var(--ink-muted);">Read ${escHtml(fc)} &rarr;</button>
                `).join("")}
              </div>
            </div>
          `).join("")}
        </div>`
      })
    : "";

  const eightFunctionsDrawerHtml = renderGridDrawer({
    id: "wiring-eight-functions",
    title: "8 Cognitive Functions Reference",
    subtitle: "Plain-English guide to the four noticing and four deciding habits",
    badge: "8 tools",
    surface: true,
    bodyHtml: `<div class="stack-md">
      ${FUNCTION_PAIRS_GUIDE.map(pair => {
        const leftFn = FUNCTION_META[pair.left];
        const rightFn = FUNCTION_META[pair.right];
        return `
          <div class="hairline-section stack-xs" style="margin-top:12px;padding-top:14px;">
            <h4 class="editorial-serif" style="margin:0;font-size:1.02rem;">${escHtml(pair.pairTitle)}</h4>
            <p class="meta-line" style="margin:0;">${escHtml(pair.takeaway)}</p>
            <div class="fn-pair-card" style="margin-top:8px;">
              ${[leftFn, rightFn].map(fn => `
                <button type="button" id="fn-card-${fn.code}" data-action="jump-fn-guide" data-fn="${escAttr(fn.code)}" class="tactile-tile" style="padding:13px 15px;">
                  <div class="flex-between" style="width:100%;">
                    <strong style="font-size:0.9rem;color:var(--accent);">${escHtml(fn.code)} \u00B7 ${escHtml(fn.name)}</strong>
                    <span class="meta-line" style="font-size:0.74rem;">${escHtml(fn.shortTag)}</span>
                  </div>
                  <div style="font-size:0.8rem;font-style:italic;color:var(--ink-muted);">"${escHtml(fn.coreQuestion)}"</div>
                </button>
              `).join("")}
            </div>
          </div>
        `;
      }).join("")}
    </div>`
  });

  const skippedHtml = ms?.skippedPillars?.length
    ? `<section class="tonal-surface flex-between">
        <div>
          <div class="kicker-upper">Optional Layers Skipped</div>
          <p class="subtitle-muted" style="margin-top:2px;">Want to add another layer or take one of the scenario quizzes later?</p>
        </div>
        <div class="flex-wrap-gap">
          ${ms.skippedPillars.map(sp => `
            <button type="button" data-action="launch-onboarding-quiz" data-step="${sp.id}" class="btn-quiet-sm">
              + ${escHtml(sp.label)}
            </button>
          `).join("")}
        </div>
      </section>`
    : "";

  return `
    <div class="editorial-wrap editorial-flow">
      ${wholePortraitHtml}
      ${braidSectionHtml}
      ${selfExplorerHtml}
      ${habitSectionHtml}
      ${ennAndInstHtml}
      <section class="stack-sm">
        ${alignmentDrawerHtml}
        ${eightFunctionsDrawerHtml}
      </section>
      ${skippedHtml}
    </div>
  `;
}

// ============================================================================
// Tab 3: Sky & Transits (Focal Summary + Timeline + Compact Chapter Rows)
// ============================================================================

function openTransitChapterDrawer(idx, triggerEl) {
  const isCouple = state.mode === "couple" && state.profileB && state.transitsB;
  const activeTr = isCouple && state.transitCoupleSlot === "b" ? state.transitsB : state.transitsA;
  const hit = (activeTr?.tier1Chapters || [])[idx];
  if (!hit) return;

  const bodyHtml = `
    <div class="reading-prose"><p>${escHtml(hit.readingBody)}</p></div>
    <details class="tech-astro-details">
      <summary>Technical Astrology Details</summary>
      <div class="tech-astro-details-body">
        <div><strong>Aspect:</strong> ${escHtml(hit.readingTitle)}</div>
        <div><strong>Coordinates:</strong> ${escHtml(hit.pillCoords)}</div>
      </div>
    </details>
  `;

  openDetailDrawer({
    kicker: hit.timingBadge || "Active Chapter",
    title: hit.plainTitle || hit.readingTitle,
    metaHtml: hit.nextPeakIso ? `Peak date: ${escHtml(hit.nextPeakIso)}` : "Active cycle",
    bodyHtml,
    footerHtml: hit.nextPeakIso
      ? `<button type="button" data-action="jump-transit-date-drawer" data-date="${escAttr(hit.nextPeakIso)}" class="btn-primary">Preview Peak Date (${escHtml(hit.nextPeakIso)}) &rarr;</button>`
      : "",
    triggerEl
  });
}

function renderTransitsDynamicInner() {
  const isCouple = state.mode === "couple" && state.profileB && state.transitsB;
  const isSharedView = isCouple && state.transitCoupleSlot === "shared";
  const activeProf = isCouple && state.transitCoupleSlot === "b" ? state.profileB : state.profileA;
  const activeTr = isCouple && state.transitCoupleSlot === "b" ? state.transitsB : state.transitsA;
  const interp = txt => escHtml(canonicalInterp(txt));

  if (!activeTr) {
    return `<div class="tonal-surface">Calculating sky positions...</div>`;
  }

  const lun = activeTr.lunation;
  const centerDate = resolveTransitTargetDate(state.transitDateStr, { useNow: state.transitUseNow });

  if (isSharedView && state.transitsA?.sharedWeek) {
    const sw = state.transitsA.sharedWeek;
    return `
      <div class="editorial-flow">
        <section class="editorial-canvas-band stack-md">
          <h3 class="editorial-section-title editorial-serif">${escHtml(sw.headline)}</h3>
          <div class="reading-prose">
            ${sw.paragraphs.map(p => `<p>${interp(p)}</p>`).join("")}
          </div>
        </section>

        <section class="editorial-rule cards-grid-2">
          ${[
            { name: state.profileA.name, list: sw.topA },
            { name: state.profileB.name, list: sw.topB }
          ].map(col => `
            <div class="tonal-surface stack-sm">
              <h3 class="editorial-serif" style="margin:0;font-size:1.18rem;">${escHtml(col.name)}</h3>
              ${col.list.length
                ? col.list.map(h => `
                    <div class="chapter-row stack-xs">
                      <div class="flex-between">
                        <strong style="font-size:0.94rem;">${escHtml(h.plainTitle || h.readingTitle)}</strong>
                        <span class="tag-badge">${escHtml(h.timingBadge || h.readingTag)}</span>
                      </div>
                      <div class="reading-prose" style="font-size:0.93rem;"><p>${interp(h.readingBody)}</p></div>
                    </div>
                  `).join("")
                : `<p class="meta-line">Quiet long-range week. Switch to an individual person for daily short-term shifts.</p>`}
            </div>
          `).join("")}
        </section>
      </div>
    `;
  }

  const tier1All = activeTr.tier1Chapters || [];
  const tier1Primary = tier1All.slice(0, 4);
  const tier1Overflow = tier1All.slice(4);

  const biWheelChords = tier1All
    .filter(h => h.dimension === "Geocentric" && PLANET_IDS.includes(h.nId))
    .slice(0, 8)
    .map(h => ({
      id: h.id,
      a: h.nId,
      b: h.tId,
      col: h.aspectType === "Trine" || h.aspectType === "Sextile" ? "--aspect-trine" : h.aspectType === "Square" || h.aspectType === "Opposition" ? "--aspect-opp" : "--accent",
      label: `${h.tName} ${h.aspectType} Natal ${h.nName} (${h.orbText})`,
      sub: h.readingTag
    }));

  const biWheelSvg = renderConcentricBiWheelSVG({
    innerProfile: activeProf,
    outerItemsMap: activeTr.skyGeo,
    innerLabel: `${activeProf.name} Natal`,
    outerLabel: `Sky ${activeTr.targetDateIso}`,
    chords: biWheelChords,
    chordAction: "noop"
  });

  const renderChapterRow = (hit, idx) => `
    <button type="button" data-action="open-transit-drawer" data-idx="${idx}" class="tactile-row stagger-item" style="--stagger-i:${Math.min(idx, 6)};">
      <div class="flex-between" style="width:100%;">
        <strong class="editorial-serif" style="font-size:1.12rem;">${escHtml(hit.plainTitle || hit.readingTitle)}</strong>
        <span class="tag-badge tag-accent">${escHtml(hit.timingBadge || hit.readingTag)}</span>
      </div>
      <div style="font-size:0.9rem;color:var(--ink-muted);line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
        ${escHtml(hit.readingBody)}
      </div>
      <span class="btn-text-link" style="font-size:0.78rem;">Read details &rarr;</span>
    </button>
  `;

  const techBodyList = Object.values(activeTr.skyGeo || {})
    .map(b => `${b.name}: ${b.signLabel}${b.rx ? " (Rx)" : ""}`)
    .join(" \u00B7 ");

  return `
    <div class="editorial-flow">
      <!-- Focal Point: Plain-Language Daily Theme -->
      <section class="editorial-canvas-band stack-sm">
        <div class="flex-between">
          <div class="kicker-upper" style="color:var(--accent);">Today's Rhythm</div>
          <div class="meta-line" style="font-size:0.78rem;">
            ${lun.phaseGlyph} ${escHtml(lun.phaseName)} in ${escHtml(activeTr.moonSign)}
            ${lun.nextNewIso ? ` \u00B7 <button type="button" data-action="jump-transit-date" data-date="${escAttr(lun.nextNewIso)}" class="btn-text-link" style="font-size:0.78rem;">New Moon ${escHtml(lun.nextNewIso)}</button>` : ""}
            ${lun.nextFullIso ? ` \u00B7 <button type="button" data-action="jump-transit-date" data-date="${escAttr(lun.nextFullIso)}" class="btn-text-link" style="font-size:0.78rem;">Full Moon ${escHtml(lun.nextFullIso)}</button>` : ""}
          </div>
        </div>
        <h3 class="editorial-section-title editorial-serif" style="margin:0;">${escHtml(activeTr.dailyHeadline || "Today's Pace")}</h3>
        <div class="reading-prose">
          ${(activeTr.skySummary || []).map(p => `<p>${escHtml(p)}</p>`).join("")}
        </div>
        ${activeTr.dailyGuidance
          ? `<div class="sky-guidance-strip">
              <div class="sky-guidance-pill">
                <span class="kicker-upper" style="color:var(--earth);">Good For</span>
                <span>${escHtml(activeTr.dailyGuidance.goodFor)}</span>
              </div>
              <div class="sky-guidance-pill">
                <span class="kicker-upper" style="color:var(--fire);">Watch For</span>
                <span>${escHtml(activeTr.dailyGuidance.watchFor)}</span>
              </div>
            </div>`
          : ""}
      </section>

      <!-- Six-Month Chapter Timeline -->
      <section class="editorial-rule stack-sm">
        <div>
          <div class="kicker-upper">Next 6 Months at a Glance</div>
          <h3 class="editorial-section-title editorial-serif">Active Chapters &amp; Turning Points</h3>
          <p class="subtitle-muted" style="font-size:0.82rem;">Each bar marks when a longer life theme is active. Tap any peak diamond to jump straight to that date.</p>
        </div>
        <div id="timelineStage" style="position:relative;margin-top:8px;">
          ${renderTransitTimelineSVG(activeTr.chapterArcs, { targetDateIso: activeTr.targetDateIso, centerDate })}
        </div>
      </section>

      <!-- Active Long-Range Chapters -->
      <section class="editorial-rule stack-sm">
        <div class="flex-between">
          <div>
            <div class="kicker-upper" style="color:var(--accent);">What's Active Right Now</div>
            <h3 class="editorial-section-title editorial-serif">Longer Life Themes</h3>
          </div>
        </div>

        ${tier1Primary.length
          ? `<div>${tier1Primary.map((hit, idx) => renderChapterRow(hit, idx)).join("")}</div>`
          : `<p class="meta-line">No major long-range crossings peak on this exact date. Tap a diamond on the timeline above to preview the next turning point.</p>`}

        ${tier1Overflow.length
          ? renderGridDrawer({
              id: "transits-more-chapters",
              title: `More active themes (${tier1Overflow.length})`,
              bodyHtml: `<div>${tier1Overflow.map((hit, i) => renderChapterRow(hit, i + 4)).join("")}</div>`
            })
          : ""}
      </section>

      <!-- Secondary Drawers: Short-Term Shifts & Opt-In Technical Sky Data -->
      <section class="stack-sm">
        ${renderGridDrawer({
          id: "transits-weather",
          title: "This Week's Quick Shifts",
          subtitle: "Short-term mood, conversation, and energy waves",
          badge: activeTr.tier2Weather.length ? `${activeTr.tier2Weather.length}` : "Quiet",
          surface: true,
          bodyHtml: activeTr.tier2Weather.length
            ? `<div class="cards-grid-2">
                ${activeTr.tier2Weather.slice(0, 4).map(hit => `
                  <div class="stack-xs" style="padding:6px 2px;">
                    <div class="flex-between">
                      <strong style="font-size:0.93rem;">${escHtml(hit.plainTitle || hit.readingTitle)}</strong>
                      <span class="tag-badge">${escHtml(hit.timingBadge || hit.motion)}</span>
                    </div>
                    <div class="reading-prose" style="font-size:0.91rem;"><p>${escHtml(hit.readingBody)}</p></div>
                    <div class="meta-line" style="font-size:0.72rem;">${escHtml(hit.readingTitle)} \u00B7 ${escHtml(hit.pillCoords)}</div>
                  </div>
                `).join("")}
              </div>`
            : `<p class="meta-line">Fast-moving daily angles are quiet right now.</p>`
        })}

        ${renderGridDrawer({
          id: "transits-biwheel",
          title: `Technical Sky Chart & Live Positions (${activeTr.targetDateIso})`,
          subtitle: "Degrees, aspects, retrograde flags, and concentric wheel for astrology readers",
          surface: true,
          bodyHtml: `<div class="stack-md">
            <div class="meta-line" style="font-size:0.76rem;line-height:1.55;">${escHtml(techBodyList)}</div>
            <div id="wheelStage" style="position:relative;margin-top:4px;">
              ${biWheelSvg}
              <div id="wheelTooltip" class="wheel-tooltip" aria-hidden="true"></div>
            </div>
          </div>`
        })}
      </section>
    </div>
  `;
}

function renderTransitsTab() {
  const isCouple = state.mode === "couple" && state.profileB && state.transitsB;
  const activeProf = isCouple && state.transitCoupleSlot === "b" ? state.profileB : state.profileA;

  const coupleToggleHtml = isCouple
    ? `<div class="seg-clean" role="group" aria-label="Transit Person View">
        <button type="button" data-action="set-transit-slot" data-slot="a" class="seg-clean-btn ${state.transitCoupleSlot === "a" ? "active" : ""}">${escHtml(state.profileA.name)}</button>
        <button type="button" data-action="set-transit-slot" data-slot="b" class="seg-clean-btn ${state.transitCoupleSlot === "b" ? "active" : ""}">${escHtml(state.profileB.name)}</button>
        <button type="button" data-action="set-transit-slot" data-slot="shared" class="seg-clean-btn ${state.transitCoupleSlot === "shared" ? "active" : ""}">Shared</button>
      </div>`
    : `<div>
        <div class="kicker-upper" style="color:var(--accent);">Live Sky</div>
        <h2 class="editorial-title-lg editorial-serif">${escHtml(activeProf.name)}'s Sky</h2>
      </div>`;

  const scrubberHtml = `
    <div class="date-scrubber-pill">
      <button type="button" data-action="step-transit-days" data-days="-7" class="seg-clean-btn">&larr; 7d</button>
      <input id="transitDateInput" type="date" min="1920-01-01" max="2040-12-31" value="${escAttr(state.transitDateStr)}" class="date-scrubber-input" aria-label="Select Transit Date" />
      <button type="button" data-action="jump-transit-today" class="seg-clean-btn" style="color:var(--accent);">Today</button>
      <button type="button" data-action="step-transit-days" data-days="7" class="seg-clean-btn">7d &rarr;</button>
      <button type="button" data-action="step-transit-days" data-days="30" class="seg-clean-btn">30d &rarr;</button>
    </div>
  `;

  return `
    <div class="editorial-wrap stack-lg">
      <div class="transit-controls-bar divider-bottom">
        ${coupleToggleHtml}
        ${scrubberHtml}
      </div>
      <div id="transitsDynamicMount">${renderTransitsDynamicInner()}</div>
    </div>
  `;
}

function updateTransitsInPlace() {
  if (state.tab !== "transits") {
    renderAll();
    return;
  }
  const mount = document.getElementById("transitsDynamicMount");
  const dateInp = document.getElementById("transitDateInput");
  if (!mount) {
    renderAll();
    return;
  }
  if (dateInp && dateInp.value !== state.transitDateStr) {
    dateInp.value = state.transitDateStr;
  }
  document.querySelectorAll("[data-action='set-transit-slot']").forEach(btn => {
    btn.classList.toggle("active", btn.getAttribute("data-slot") === state.transitCoupleSlot);
  });
  swapWithCrossfade(mount, renderTransitsDynamicInner());
  attachWheelTooltips();
  requestAnimationFrame(() => syncAllSlidingThumbs());
}

// ============================================================================
// Tab 4: Houses (Calm Tile Grid -> Detail Drawer) & 3D Sky (Declination Focal + Drawers)
// ============================================================================

function openHouseDetailDrawer(houseId, triggerEl) {
  const profile = getActiveProfile();
  const h = (profile.houses || []).find(x => x.id === houseId);
  if (!h) return;
  const interp = txt => escHtml(canonicalInterp(txt));
  const rulerObj = profile.items[h.ruler] || profile.items.sun;
  const occText = h.occupants.length
    ? h.occupants.map(oid => `${profile.items[oid]?.glyph || ""} ${profile.items[oid]?.name || oid}`).join(", ")
    : "Open arena";

  const bodyHtml = `
    <p class="lead-summary">${interp(h.arena || "")}</p>
    <div class="reading-prose">
      ${(h.astro || []).map(p => `<p>${interp(p)}</p>`).join("")}
    </div>
    ${(h.mbti || []).length ? `<div class="hairline-section reading-prose">${h.mbti.map(p => `<p>${interp(p)}</p>`).join("")}</div>` : ""}
  `;

  openDetailDrawer({
    kicker: `${h.name} \u00B7 ${h.shortLabel}`,
    title: h.title,
    metaHtml: `${escHtml(h.cuspSign)} \u00B7 Ruler: ${escHtml(rulerObj.name)} \u00B7 ${escHtml(occText)}`,
    bodyHtml,
    footerHtml: `<button type="button" data-action="inspect-item-from-drawer" data-id="${escAttr(h.id)}" class="btn-primary">Inspect on Chart Wheel &rarr;</button>`,
    triggerEl
  });
}

function renderHousesOrMagiTab(profile) {
  if (profile.effectiveHouseSystem === "magi") {
    return renderDeclinationsAndHelioTab(profile);
  }

  const occupiedCount = profile.houses.filter(h => h.occupants.length > 0).length;

  return `
    <div class="editorial-wrap editorial-flow">
      <section class="editorial-hero flex-between">
        <div>
          <div class="kicker-upper" style="color:var(--accent);">Life Arenas</div>
          <h2 class="editorial-title-lg editorial-serif">${escHtml(profile.name)}'s 12 Houses</h2>
          <p class="subtitle-muted">Tap any house to read its guide and inspect it on the wheel.</p>
        </div>
        <span class="tag-badge">${occupiedCount} active \u00B7 ${12 - occupiedCount} open \u00B7 ${escHtml(profile.effectiveHouseSystem)}</span>
      </section>

      <section class="houses-grid">
        ${profile.houses.map((h, i) => {
          const rulerObj = profile.items[h.ruler] || profile.items.sun;
          const occText = h.occupants.length
            ? h.occupants.map(oid => profile.items[oid]?.name).filter(Boolean).join(", ")
            : `Open (via ${rulerObj.name})`;
          return `
            <button type="button" data-action="open-house-drawer" data-id="${h.id}" class="tactile-tile stagger-item" style="--stagger-i:${Math.min(i, 6)};">
              <div class="stack-xs">
                <div class="flex-between">
                  <span class="kicker-upper" style="color:var(--accent);">${escHtml(h.name)} \u00B7 ${escHtml(h.cuspSign)}</span>
                </div>
                <div class="editorial-serif" style="font-size:1.12rem;font-weight:600;">${escHtml(h.title)}</div>
                <div class="meta-line" style="font-size:0.79rem;">${escHtml(occText)}</div>
              </div>
              <span class="btn-text-link" style="font-size:0.78rem;">Read guide &rarr;</span>
            </button>
          `;
        }).join("")}
      </section>
    </div>
  `;
}

function renderDeclinationsAndHelioTab(profile) {
  const mr = profile.magiReadings || { overview: [], chironCards: [], saturnCards: [], declinationCards: [] };
  const interp = txt => escHtml(canonicalInterp(txt));
  const helioList = HELIO_BODY_IDS.map(id => profile.helioItems?.[id]).filter(Boolean);
  const helioLatPairs = profile.magi?.helioLatAspects || [];

  return `
    <div class="editorial-wrap editorial-flow">
      <section class="editorial-hero stack-md">
        <div class="flex-between">
          <div>
            <div class="kicker-upper" style="color:var(--accent);">3D Geometry &amp; Sun-Centered View</div>
            <h2 class="editorial-title-lg editorial-serif">${escHtml(profile.name)}: Vertical Sky &amp; Practical Footing</h2>
          </div>
          <button type="button" data-action="open-helio-wheel" class="btn-quiet">Open Sun-Centered Wheel &rarr;</button>
        </div>
        <div class="quiet-note">
          Vertical sky alignments track planets traveling at the same height north or south of the equator, while the Sun-centered view shows where practical grounding meets everyday action.
        </div>
        ${profile.magi?.moonApproxNote
          ? `<div class="quiet-note">${escHtml(profile.magi.moonApproxNote)}</div>`
          : ""}
        <div class="reading-prose">
          ${mr.overview.map(p => `<p>${interp(p)}</p>`).join("")}
        </div>
      </section>

      <section class="editorial-rule stack-sm">
        <div>
          <h3 class="editorial-section-title editorial-serif">North &amp; South Declination Ladder (0\u00B0 to 28\u00B0)</h3>
          <p class="subtitle-muted">Parallels (same hemisphere within 1.2\u00B0, green) and Contra-Parallels (mirrored across the equator, dashed coral).</p>
        </div>
        <div id="wheelStage" style="position:relative;margin-top:8px;">
          ${renderFoldedDeclinationScaleSVG(profile, { selectedId: state.selectedId })}
          <div id="wheelTooltip" class="wheel-tooltip" aria-hidden="true"></div>
        </div>
      </section>

      <section class="stack-sm">
        ${renderGridDrawer({
          id: "magi-chiron",
          title: "Supportive Chiron Alignments",
          subtitle: "Trust & earned warmth within 3.0\u00B0",
          badge: `${mr.chironCards.length}`,
          surface: true,
          open: mr.chironCards.length > 0,
          bodyHtml: mr.chironCards.length
            ? mr.chironCards.map(c => `
                <div class="chapter-row stack-xs">
                  <strong style="font-size:0.94rem;">${escHtml(c.title)}</strong>
                  <div class="meta-line" style="font-size:0.76rem;">${escHtml(c.badge)} \u00B7 ${escHtml(c.pill)}</div>
                  <div class="reading-prose" style="font-size:0.92rem;"><p>${interp(c.body)}</p></div>
                </div>
              `).join("")
            : `<p class="meta-line">Chiron operates independently without a <=3.0\u00B0 natal link to Venus, Jupiter, Sun, Moon, or Neptune.</p>`
        })}

        ${renderGridDrawer({
          id: "magi-saturn",
          title: "Saturn Pacing & Standards",
          subtitle: "Where clear boundaries pay off",
          badge: `${mr.saturnCards.length}`,
          surface: true,
          bodyHtml: mr.saturnCards.length
            ? mr.saturnCards.map(c => `
                <div class="chapter-row stack-xs">
                  <strong style="font-size:0.94rem;">${escHtml(c.title)}</strong>
                  <div class="meta-line" style="font-size:0.76rem;">${escHtml(c.pill)}</div>
                  <div class="reading-prose" style="font-size:0.92rem;"><p>${interp(c.body)}</p></div>
                </div>
              `).join("")
            : `<p class="meta-line">Personal placements sit clear of tight <=3.0\u00B0 Saturn friction angles.</p>`
        })}

        ${renderGridDrawer({
          id: "magi-dec-cards",
          title: "Declination Pair Readings",
          badge: `${mr.declinationCards.length}`,
          surface: true,
          bodyHtml: mr.declinationCards.length
            ? `<div class="cards-grid-2">
                ${mr.declinationCards.map(c => `
                  <div class="stack-xs" style="padding:8px 2px;">
                    <strong style="font-size:0.92rem;">${escHtml(c.title)}</strong>
                    <div class="meta-line" style="font-size:0.76rem;">${escHtml(c.badge)} \u00B7 ${escHtml(c.pill)}</div>
                    <div class="reading-prose" style="font-size:0.91rem;"><p>${interp(c.body)}</p></div>
                  </div>
                `).join("")}
              </div>`
            : `<p class="meta-line">No geocentric declination pairs fall within strict 1.2\u00B0 tolerance.</p>`
        })}

        ${renderGridDrawer({
          id: "magi-helio-table",
          title: "Sun-Centered (Heliocentric) 10-Body Table & Orbital Latitudes",
          surface: true,
          bodyHtml: `<div class="stack-md">
            <div class="helio-table-wrap">
              <table class="helio-table">
                <thead>
                  <tr>
                    <th>Body</th>
                    <th>Helio Longitude</th>
                    <th>Orbital Latitude</th>
                    <th>Tightest Aspect (&le;3.0\u00B0)</th>
                    <th>Read</th>
                  </tr>
                </thead>
                <tbody>
                  ${helioList.map(h => {
                    const topH = (profile.magi?.helioAspects || []).find(a => a.a === h.id || a.b === h.id);
                    const topPartner = topH ? (topH.a === h.id ? topH.bName : topH.aName) : "";
                    return `
                      <tr>
                        <td><strong>${h.glyph} ${escHtml(h.name)}</strong></td>
                        <td>${escHtml(h.signLabel)}</td>
                        <td>${escHtml(h.hlatLabel)}</td>
                        <td>${topH ? `${escHtml(topH.type)} ${escHtml(topPartner)} (within ${escHtml(topH.orbText)})` : `<span style="color:var(--ink-muted);">Unaspected</span>`}</td>
                        <td><button type="button" data-action="inspect-helio-item" data-id="${h.id}" class="helio-row-btn">Inspect &rarr;</button></td>
                      </tr>
                    `;
                  }).join("")}
                </tbody>
              </table>
            </div>
            ${helioLatPairs.length
              ? `<div class="quiet-note">
                  <strong style="color:var(--ink);">Orbital Plane Alignments (&le;0.30\u00B0):</strong>
                  ${helioLatPairs.map(lp => `${escHtml(lp.aName)} ${escHtml(lp.type)} ${escHtml(lp.bName)} (within ${escHtml(lp.orbText)})`).join(" \u00B7 ")}
                </div>`
              : ""}
          </div>`
        })}
      </section>
    </div>
  `;
}

// ============================================================================
// Tab 5: Together (Editorial Pair Hero + Single Lens + Tactile A x B Explorer + Drawers)
// ============================================================================

function renderRelCrossResultHtml(pA, pB) {
  const interp = txt => escHtml(canonicalInterp(txt));
  const res = computeCrossPersonPairReading(pA, pB, state.relCrossKeyA, state.relCrossKeyB, state.relationshipContext);
  if (!res) return "";
  return `
    <div class="crossref-result-box stack-md">
      <div class="split-compare-2">
        <div class="split-col-pill">
          <div class="kicker-upper" style="color:var(--accent);">${escHtml(pA.name)}</div>
          <strong style="font-size:0.92rem;">${escHtml(res.leftTrait.shortPill)}</strong>
          <div class="meta-line" style="font-size:0.74rem;">${escHtml(res.leftTrait.group)}</div>
        </div>
        <div class="split-col-pill">
          <div class="kicker-upper" style="color:var(--air);">${escHtml(pB.name)}</div>
          <strong style="font-size:0.92rem;">${escHtml(res.rightTrait.shortPill)}</strong>
          <div class="meta-line" style="font-size:0.74rem;">${escHtml(res.rightTrait.group)}</div>
        </div>
      </div>

      <div class="flex-between">
        <h4 class="editorial-serif" style="margin:0;font-size:1.18rem;">${escHtml(res.headline)}</h4>
        <span class="tag-badge tag-accent">${escHtml(res.badge)} \u00B7 ${escHtml(res.lensLabel)}</span>
      </div>

      <div class="reading-prose" style="font-size:0.96rem;">
        ${res.paragraphs.map(p => `<p>${interp(p)}</p>`).join("")}
      </div>

      <div class="quiet-note" style="font-size:0.86rem;">
        ${interp(res.playbook)}
      </div>
    </div>
  `;
}

function renderRosterBarHtml(activePersonId) {
  const people = state.savedPeople || [];
  const activePerson = people.find(p => p.id === activePersonId) || null;
  return `
    <section class="roster-bar">
      <div class="roster-bar-head">
        <div class="kicker-upper" style="color:var(--accent);">Saved People (${people.length})</div>
        <div class="flex-wrap-gap" style="gap:8px;">
          ${activePerson
            ? `<button type="button" data-action="edit-roster-person" data-pid="${escAttr(activePerson.id)}" class="btn-text-link" style="font-size:0.76rem;">Edit ${escHtml(activePerson.input?.label || "Person")}</button>
               <button type="button" data-action="remove-roster-person" data-pid="${escAttr(activePerson.id)}" class="btn-text-link" style="font-size:0.76rem;color:var(--fire);">Remove</button>`
            : ""}
          <button type="button" data-action="add-roster-person" class="btn-quiet-sm" style="min-height:30px;padding:4px 12px;font-size:0.76rem;">+ Add Person</button>
        </div>
      </div>
      ${people.length
        ? `<div class="roster-chip-wrap" role="group" aria-label="Saved People Roster">
            ${people.map(person => {
              const isSelected = state.mode === "couple" && person.id === activePersonId;
              const ctxId = normalizeRelationshipContext(person.relationshipContext);
              const ctxLabel = RELATIONSHIP_CONTEXTS[ctxId]?.label || "Romantic";
              return `
                <button type="button" data-action="select-roster-person" data-pid="${escAttr(person.id)}" data-ctx="${escAttr(ctxId)}"
                  class="roster-chip ${isSelected ? "active" : ""}">
                  <span>${escHtml(person.input?.label || "Person")}</span>
                  <span class="roster-chip-ctx">${escHtml(ctxLabel)}</span>
                </button>
              `;
            }).join("")}
          </div>`
        : ""}
    </section>
  `;
}

function renderSynastryTab() {
  const pA = state.profileA;
  const pB = state.profileB;
  const people = state.savedPeople || [];
  if (!pB) {
    return `
      <div class="editorial-wrap editorial-flow">
        ${people.length ? renderRosterBarHtml(state.activePersonId) : ""}
        <section class="together-invite-stage">
          <div class="kicker-upper" style="color:var(--accent);">Together Mode</div>
          <h2 class="editorial-title-lg editorial-serif" style="margin:0;">${people.length ? "Pick Someone to Compare" : "Compare Two Profiles"}</h2>
          <p class="subtitle-muted" style="max-width:44ch;">
            ${people.length
              ? "Tap any saved person above to compare immediately, or add someone new."
              : "Add a partner, friend, or collaborator with birth info or known personality types to unlock cross-system chemistry, communication translation, and shared timing."}
          </p>
          <button type="button" data-action="start-together-onboarding" class="btn-primary" style="min-height:46px;padding:10px 22px;margin-top:6px;">
            ${people.length ? "+ Add Another Person" : "Add a Person"} &rarr;
          </button>
        </section>
      </div>
    `;
  }

  const isMagi = pA.effectiveHouseSystem === "magi";
  const interp = txt => escHtml(canonicalInterp(txt));
  const rm = pA.relationshipMultisystem;
  const ctxId = normalizeRelationshipContext(state.relationshipContext);
  const ctxMeta = RELATIONSHIP_CONTEXTS[ctxId];
  const traitsA = listProfileActiveTraits(pA);
  const traitsB = listProfileActiveTraits(pB);
  const cogBridge = rm?.cogBridge || buildCoupleCognitiveBridge(pA.mbti, pB.mbti, pA.name, pB.name, ctxId);

  const lensBarHtml = `
    <section class="editorial-hero stack-md">
      <div class="flex-between">
        <div>
          <div class="kicker-upper rel-kicker">${escHtml(ctxMeta.heroKicker || "Relationship Portrait")}</div>
          <h2 class="editorial-title-lg editorial-serif">${escHtml(pA.name)} &amp; ${escHtml(pB.name)}</h2>
          <p class="subtitle-muted">${escHtml(ctxMeta.focusHint)}</p>
        </div>
        <div class="seg-clean" role="group" aria-label="Relationship Lens">
          ${Object.values(RELATIONSHIP_CONTEXTS).map(rc => `
            <button type="button" data-action="set-rel-context" data-ctx="${rc.id}"
              class="seg-clean-btn ${ctxId === rc.id ? "active" : ""}">
              ${escHtml(rc.label)}
            </button>
          `).join("")}
        </div>
      </div>

      ${(rm?.overview || []).length
        ? `<div class="reading-prose">
            ${rm.overview.map(p => `<p>${interp(p)}</p>`).join("")}
          </div>`
        : ""}

      ${(rm?.takeaways || []).length
        ? `<div class="cards-grid-3 editorial-rule" style="padding-top:22px;margin-top:8px;">
            ${rm.takeaways.map((t, i) => `
              <div class="stagger-item stack-xs" style="--stagger-i:${Math.min(i, 6)};">
                <div class="flex-between">
                  <span class="kicker-upper rel-kicker">${escHtml(t.num)}</span>
                  <span class="tag-badge">${escHtml(t.badge)}</span>
                </div>
                <strong class="editorial-serif" style="font-size:1.08rem;">${escHtml(t.title)}</strong>
                <p style="margin:0;font-size:0.89rem;line-height:1.58;color:var(--ink-muted);">${interp(t.body)}</p>
              </div>
            `).join("")}
          </div>`
        : ""}
    </section>
  `;

  const crossLabHtml = traitsA.length && traitsB.length
    ? `<section id="relCrossLab" class="editorial-rule stack-md">
        <div class="flex-between">
          <div>
            <div class="kicker-upper rel-kicker">Interactive Cross-Reference Explorer</div>
            <h3 class="editorial-section-title editorial-serif">${escHtml(ctxMeta.crossLabTitle || "Compare Any Two Traits")}</h3>
            <p class="subtitle-muted">${escHtml(ctxMeta.crossLabHint || `Pick a curated comparison or select one trait from ${pA.name} and one from ${pB.name}.`)}</p>
          </div>
          <button type="button" data-action="open-modal" class="btn-quiet-sm">Edit People</button>
        </div>

        ${(rm?.presets || []).length
          ? `<div class="preset-chip-rail" aria-label="Curated Pair Comparisons">
              ${rm.presets.map(pr => {
                const active = state.relCrossKeyA === pr.keyA && state.relCrossKeyB === pr.keyB;
                return `
                  <button type="button" data-action="pick-rel-preset" data-ka="${escAttr(pr.keyA)}" data-kb="${escAttr(pr.keyB)}"
                    class="placement-chip ${active ? "active" : ""}">
                    ${escHtml(pr.label)}
                  </button>
                `;
              }).join("")}
            </div>`
          : ""}

        <div class="trait-explorer-grid">
          <div class="trait-rail-col">
            <div class="kicker-upper" style="color:var(--accent);">${escHtml(pA.name)}'s Trait</div>
            <div class="trait-rail" data-rail="rel-a">
              ${traitsA.map(t => `
                <button type="button" data-action="pick-rel-trait" data-side="a" data-key="${escAttr(t.key)}"
                  class="trait-pill ${state.relCrossKeyA === t.key ? "active" : ""}">
                  <span class="trait-dot" style="--dot-col:${TRAIT_DOT_COLOR[t.group] || "var(--accent)"};"></span>
                  <span>${escHtml(t.shortPill)}</span>
                </button>
              `).join("")}
            </div>
          </div>

          <div class="trait-rail-col">
            <div class="kicker-upper" style="color:var(--air);">${escHtml(pB.name)}'s Trait</div>
            <div class="trait-rail" data-rail="rel-b">
              ${traitsB.map(t => `
                <button type="button" data-action="pick-rel-trait" data-side="b" data-key="${escAttr(t.key)}"
                  class="trait-pill ${state.relCrossKeyB === t.key ? "active-b" : ""}">
                  <span class="trait-dot" style="--dot-col:${TRAIT_DOT_COLOR[t.group] || "var(--air)"};"></span>
                  <span>${escHtml(t.shortPill)}</span>
                </button>
              `).join("")}
            </div>
          </div>
        </div>

        <div id="relCrossResultMount">${renderRelCrossResultHtml(pA, pB)}</div>
      </section>`
    : "";

  const cogBridgeDrawer = cogBridge
    ? renderGridDrawer({
        id: "rel-cog-bridge",
        title: `${ctxMeta.mindDrawerTitle || "Mind \u00D7 Mind Translation"} (${pA.mbti} & ${pB.mbti})`,
        subtitle: `${cogBridge.sharedFunctions.length} shared cognitive tools`,
        surface: true,
        bodyHtml: `<div class="stack-md">
          <div class="reading-prose">
            <p>${escHtml(cogBridge.shorthand)}</p>
            <p>${escHtml(cogBridge.repairNote)}</p>
          </div>
          ${cogBridge.bridges.length
            ? `<div class="cards-grid-2">
                ${cogBridge.bridges.map(b => `
                  <div class="stack-xs" style="padding:8px 2px;">
                    <strong style="font-size:0.86rem;color:var(--accent);">${escHtml(b.pair)}</strong>
                    <p style="margin:0;font-size:0.87rem;line-height:1.55;">${escHtml(b.note)}</p>
                  </div>
                `).join("")}
              </div>`
            : ""}
        </div>`
      })
    : "";

  const driveAndInstDrawer = (rm?.driveSection || rm?.instinctSection)
    ? renderGridDrawer({
        id: "rel-drive-inst",
        title: ctxMeta.driveDrawerTitle || "Drive & Everyday Priorities Comparison",
        subtitle: [rm.driveSection?.headline, rm.instinctSection?.headline].filter(Boolean).join(" \u00B7 "),
        surface: true,
        bodyHtml: `<div class="${rm.driveSection && rm.instinctSection ? "cards-grid-2" : "stack-md"}">
          ${rm.driveSection
            ? `<div class="stack-xs">
                <div class="kicker-upper" style="color:var(--fire);">Drive \u00D7 Drive (Enneagram)</div>
                <strong class="editorial-serif" style="font-size:1.12rem;">${escHtml(rm.driveSection.headline)}</strong>
                <div class="reading-prose" style="font-size:0.94rem;">
                  ${rm.driveSection.paragraphs.map(pr => `<p>${interp(pr)}</p>`).join("")}
                </div>
              </div>`
            : ""}
          ${rm.instinctSection
            ? `<div class="stack-xs">
                <div class="kicker-upper" style="color:var(--earth);">Priorities \u00D7 Priorities</div>
                <strong class="editorial-serif" style="font-size:1.12rem;">${escHtml(rm.instinctSection.headline)}</strong>
                <div class="reading-prose" style="font-size:0.94rem;">
                  ${rm.instinctSection.paragraphs.map(pr => `<p>${interp(pr)}</p>`).join("")}
                </div>
              </div>`
            : ""}
        </div>`
      })
    : "";

  let skyDrawersHtml = "";
  const bothHaveSky = !pA.isTypologyOnly && !pB.isTypologyOnly && pA.items && pB.items;
  if (bothHaveSky) {
    const chords = (state.synastry?.wheelChords || []).map(c => ({
      ...c,
      label: canonicalInterp(c.label)
    }));
    const biWheelSvg = renderConcentricBiWheelSVG({
      innerProfile: pA,
      outerItemsMap: pB.items,
      innerLabel: pA.name,
      outerLabel: pB.name,
      chords,
      activeChordId: state.synastryId,
      chordAction: "select-synastry",
      outerNodeAction: "switch-b"
    });

    if (isMagi && state.magiCouple?.readings) {
      const mr = state.magiCouple.readings;
      const allMagiBody = `
        <div class="stack-sm">
          ${mr.chironCards.map(c => `
            <div class="chapter-row stack-xs">
              <div class="flex-between">
                <strong class="editorial-serif" style="font-size:1.06rem;">${interp(c.title)}</strong>
                <span class="tag-badge tag-accent">${escHtml(c.badge)}</span>
              </div>
              <div class="meta-line" style="font-size:0.78rem;">${escHtml(c.pill)}</div>
              <div class="reading-prose" style="font-size:0.94rem;"><p>${interp(c.body)}</p></div>
            </div>
          `).join("")}
          ${mr.polygonCards.map(c => `
            <div class="chapter-row stack-xs">
              <div class="flex-between">
                <strong class="editorial-serif" style="font-size:1.06rem;">${interp(c.title)}</strong>
                <span class="meta-line" style="font-size:0.78rem;">${escHtml(c.pill)}</span>
              </div>
              <div class="reading-prose" style="font-size:0.94rem;"><p>${interp(c.body)}</p></div>
            </div>
          `).join("")}
          ${mr.saturnCards.map(c => `
            <div class="chapter-row stack-xs">
              <strong style="font-size:0.96rem;">${interp(c.title)}</strong>
              <div class="meta-line" style="font-size:0.77rem;">${escHtml(c.badge || "Pacing Check")} \u00B7 ${escHtml(c.pill)}</div>
              <div class="reading-prose" style="font-size:0.94rem;"><p>${interp(c.body)}</p></div>
            </div>
          `).join("")}
        </div>
      `;
      skyDrawersHtml = `
        ${renderGridDrawer({
          id: "rel-sky-magi",
          title: ctxMeta.magiDrawerTitle || "Sky \u00D7 Sky \u00B7 Magi Combined Geometry",
          subtitle: ctxMeta.magiDrawerSubtitle || "Warmth, recognition, and shared symmetry",
          badge: `${mr.chironCards.length + mr.polygonCards.length + mr.saturnCards.length}`,
          surface: true,
          bodyHtml: allMagiBody
        })}
        ${renderGridDrawer({
          id: "rel-biwheel",
          title: `Combined Concentric Bi-Wheel (${pA.name} & ${pB.name})`,
          surface: true,
          bodyHtml: `<div id="wheelStage" style="position:relative;margin-top:8px;">
            ${biWheelSvg}
            <div id="wheelTooltip" class="wheel-tooltip" aria-hidden="true"></div>
          </div>`
        })}
      `;
    } else {
      const links = state.synastry?.synastryLinks || [];
      skyDrawersHtml = links.length
        ? `${renderGridDrawer({
            id: "rel-sky-aspects",
            title: ctxMeta.skyDrawerTitle || "Sky \u00D7 Sky \u00B7 Cross-Chart Connections",
            subtitle: ctxMeta.skyDrawerSubtitle || "Five key geometric links between both charts",
            badge: `${links.length}`,
            surface: true,
            bodyHtml: `<div>
              ${links.map(s => `
                <div class="chapter-row stack-xs">
                  <div class="flex-between">
                    <strong class="editorial-serif" style="font-size:1.08rem;">${interp(s.title)}</strong>
                    <span class="meta-line" style="font-size:0.79rem;">${escHtml(s.aspectType)} \u00B7 within ${escHtml(s.orb)}</span>
                  </div>
                  <div class="reading-prose" style="font-size:0.95rem;"><p>${interp(s.body)}</p></div>
                  <div class="flex-wrap-gap" style="gap:14px;">
                    <button type="button" data-action="switch-to-item" data-slot="a" data-id="${s.aNode}" class="btn-text-link" style="font-size:0.8rem;">
                      ${escHtml(pA.name)}'s ${escHtml(pA.items[s.aNode].name)} &rarr;
                    </button>
                    <button type="button" data-action="switch-to-item" data-slot="b" data-id="${s.bNode}" class="btn-text-link" style="font-size:0.8rem;">
                      ${escHtml(pB.name)}'s ${escHtml(pB.items[s.bNode].name)} &rarr;
                    </button>
                  </div>
                </div>
              `).join("")}
            </div>`
          })}
          ${renderGridDrawer({
            id: "rel-biwheel",
            title: `Two-Person Concentric Bi-Wheel (${pA.name} inner \u00B7 ${pB.name} outer)`,
            surface: true,
            bodyHtml: `<div id="wheelStage" style="position:relative;margin-top:8px;">
              ${biWheelSvg}
              <div id="wheelTooltip" class="wheel-tooltip" aria-hidden="true"></div>
            </div>`
          })}`
        : "";
    }
  }

  const drawerMap = {
    sky: skyDrawersHtml,
    drive: driveAndInstDrawer,
    mind: cogBridgeDrawer
  };
  const orderedDrawersHtml = (ctxMeta.drawerOrder || ["sky", "drive", "mind"]).map(k => drawerMap[k] || "").join("");

  return `
    <div class="editorial-wrap editorial-flow together-stage" data-rel-context="${escAttr(ctxId)}">
      ${renderRosterBarHtml(state.activePersonId)}
      ${lensBarHtml}
      ${crossLabHtml}
      <section class="stack-sm">
        ${orderedDrawersHtml}
      </section>
    </div>
  `;
}

// ============================================================================
// Hover Tooltips
// ============================================================================

function attachWheelTooltips() {
  const canHover = window.matchMedia && window.matchMedia("(hover: hover)").matches;
  if (!canHover) return;

  for (const stageId of ["wheelStage", "timelineStage"]) {
    const stage = document.getElementById(stageId);
    if (!stage) continue;
    let tip = stage.querySelector(".wheel-tooltip");
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "wheel-tooltip";
      tip.setAttribute("aria-hidden", "true");
      stage.appendChild(tip);
    }

    const positionTip = ev => {
      const rect = stage.getBoundingClientRect();
      const tipW = 244;
      const tipH = tip.offsetHeight || 110;
      let left = ev.clientX - rect.left + 14;
      let top = ev.clientY - rect.top - tipH - 12;
      if (left + tipW > rect.width - 8) left = Math.max(8, ev.clientX - rect.left - tipW - 14);
      if (left < 8) left = 8;
      if (top < 8) top = Math.min(rect.height - tipH - 8, ev.clientY - rect.top + 16);
      tip.style.left = `${left.toFixed(0)}px`;
      tip.style.top = `${top.toFixed(0)}px`;
    };

    stage.querySelectorAll("[data-tip-title]").forEach(el => {
      el.addEventListener("pointerenter", ev => {
        if (ev.pointerType && ev.pointerType !== "mouse" && ev.pointerType !== "pen") return;
        const title = el.getAttribute("data-tip-title") || "";
        const meaning = el.getAttribute("data-tip-meaning") || "";
        const placement = el.getAttribute("data-tip-placement") || "";
        const hint = el.getAttribute("data-tip-hint") || "";
        tip.innerHTML = `
          <div style="font-size:0.78rem;font-weight:700;color:var(--accent);">${escHtml(title)}</div>
          <div style="font-size:0.77rem;margin-top:4px;line-height:1.4;">${escHtml(meaning)}</div>
          ${placement ? `<div style="font-size:0.72rem;margin-top:5px;color:var(--ink-muted);">${escHtml(placement)}</div>` : ""}
          ${hint ? `<div style="font-size:0.71rem;margin-top:4px;font-weight:600;color:var(--air);">${escHtml(hint)}</div>` : ""}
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
}

// ============================================================================
// Setup Modal: Calm 3-Section Rhythm, Lazy 32,500-City Search, Plain-English Timezones
// ============================================================================

function openSetupModal({ forceMode = null, forceSlot = null } = {}) {
  closeProfilePopover({ silent: true });
  closeDetailDrawer();
  state.modalOpen = true;
  state.modalError = "";
  state.showManualTzOverride = false;
  state.modalMode = forceMode || state.mode;
  state.modalSlot = forceSlot || (state.modalMode === "couple" ? state.activeSlot : "a");

  state.draftA = state.inputA ? cloneObj(state.inputA) : cleanBlankDraft();
  state.modalPersonId = state.activePersonId || null;
  state.modalRelationshipContext = normalizeRelationshipContext(state.relationshipContext);
  state.modalProvB = cloneObj(state.provenanceB || createEmptyProvenance());
  const activePerson = (state.savedPeople || []).find(p => p.id === state.modalPersonId);
  if (state.inputB) {
    state.draftB = cloneObj(state.inputB);
  } else if (activePerson) {
    state.draftB = cloneObj(activePerson.input);
    state.modalProvB = cloneObj(activePerson.provenance || createEmptyProvenance());
    state.modalRelationshipContext = normalizeRelationshipContext(activePerson.relationshipContext);
  } else {
    state.draftB = cleanBlankDraft();
  }

  renderSetupModal();

  if (!appData.citiesLoaded) {
    ensureCitiesLoaded().then(() => {
      if (state.modalOpen) refreshModalDynamicState();
    });
  }
}

function getActiveDraft() {
  return state.modalMode === "couple" && state.modalSlot === "b" ? state.draftB : state.draftA;
}

function applyPickedCityToDraft(d, picked, { resetManualOffset = true } = {}) {
  if (!d || !picked) return;
  d.cityLabel = picked.full;
  d.lat = picked.lat;
  d.lon = picked.lon;
  d.ianaTz = picked.tz;
  d.cityResolved = true;
  d.hasManualCoords = false;
  if (resetManualOffset) {
    d.manualOffsetMinutes = null;
    d.manualTzCode = "";
  }
}

function tryAutoResolveDraftCity(d, { updateDom = true } = {}) {
  if (!d || d.timeUnknown || d.cityResolved || d.hasManualCoords || !appData.citiesLoaded) return;
  const q = String(d.cityLabel || "").trim();
  if (q.length < 2) return;
  const match = matchBestCity(q, appData.cities);
  if (match) {
    applyPickedCityToDraft(d, match, { resetManualOffset: d.manualOffsetMinutes === null });
    if (updateDom && d === getActiveDraft()) {
      const cityInp = document.getElementById("inpCity");
      const latInp = document.getElementById("inpLat");
      const lonInp = document.getElementById("inpLon");
      const utcSel = document.getElementById("inpManualUtc");
      if (cityInp) cityInp.value = match.full;
      if (latInp) latInp.value = String(match.lat);
      if (lonInp) lonInp.value = String(match.lon);
      if (utcSel && d.manualOffsetMinutes === null) utcSel.value = "";
    }
  }
}

function validateDraft(d, slotName) {
  const prefix = state.modalMode === "couple" ? `${slotName}: ` : "";
  if (d.birthSkipped) {
    if (!hasAtLeastOneActiveMetric(d)) {
      return `${prefix}Add at least one layer (Birth Date, Myers-Briggs, Enneagram, or Priorities).`;
    }
    return "";
  }
  if (!d.dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(d.dateStr)) {
    return `${prefix}Please enter a valid Birth Date (YYYY-MM-DD), or check "Skip Birth Chart".`;
  }
  const year = Number(d.dateStr.slice(0, 4));
  if (year < 1920 || year > 2035) {
    return `${prefix}Birth year must be between 1920 and 2035.`;
  }
  if (!d.timeUnknown) {
    if (!d.timeStr || !/^\d{1,2}:\d{2}$/.test(d.timeStr.trim())) {
      return `${prefix}Please enter your Birth Time, or check "Unknown time".`;
    }
    const hasValidCoords = (d.cityResolved || d.hasManualCoords) &&
      d.lat !== null && d.lon !== null &&
      Number.isFinite(Number(d.lat)) && Number.isFinite(Number(d.lon));
    if (!hasValidCoords) {
      return `${prefix}Please choose a Birth City (for timezone and Rising sign), or check "Unknown time".`;
    }
    if (d.hasManualCoords && !d.cityResolved && !d.ianaTz && d.manualOffsetMinutes === null) {
      return `${prefix}Please select your birth timezone below when entering custom coordinates without a matched city.`;
    }
  }
  return "";
}

function renderLiveModalPreviewHtml(d) {
  if (!d) return "";
  if (d.birthSkipped) {
    const dispName = resolveDisplayLabel(d, state.modalMode, state.modalSlot);
    const pills = [
      d.mbti ? d.mbti : "",
      d.ennCore ? (d.ennWing || `Type ${d.ennCore}`) : "",
      d.instinct || ""
    ].filter(Boolean);
    return `
      <div class="kicker-upper" style="color:var(--accent);">${escHtml(dispName)} \u00B7 Personality-Only Preview</div>
      <div class="preview-pills-row">
        ${pills.length
          ? pills.map(p => `<span class="preview-mini-pill">${escHtml(p)}</span>`).join("")
          : `<span class="preview-mini-pill">Select at least one personality layer below</span>`}
      </div>
    `;
  }
  if (!d.dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(d.dateStr)) {
    return `<div>Enter your birth date, time, and city above to preview your chart placements.</div>`;
  }
  const year = Number(d.dateStr.slice(0, 4));
  if (year < 1920 || year > 2035) {
    return `<div>Enter a birth year between 1920 and 2035.</div>`;
  }
  const dispName = resolveDisplayLabel(d, state.modalMode, state.modalSlot);
  const Astronomy = globalThis.Astronomy || window.Astronomy;

  if (d.timeUnknown) {
    const resolved = resolveBirthUtc({
      dateStr: d.dateStr,
      timeStr: "12:00",
      timeUnknown: true,
      ianaTz: d.ianaTz,
      manualOffsetMinutes: d.manualOffsetMinutes
    });
    const bodies = computeBodies(Astronomy, resolved.utcDate, appData.chironTable);
    if (d.houseSystem === "magi") {
      const helio = computeHelioBodies(Astronomy, resolved.utcDate, appData.chironTable, bodies);
      return `
        <div class="kicker-upper" style="color:var(--accent);">${escHtml(dispName)} \u00B7 Live Preview</div>
        <div class="preview-pills-row">
          <span class="preview-mini-pill">\u2609\uFE0E ${escHtml(bodies.sun.signLabel)} Sun</span>
          <span class="preview-mini-pill">\u2295\uFE0E ${escHtml(helio.earth.signLabel)} Earth</span>
          <span class="preview-mini-pill">Magi Geometry</span>
        </div>
      `;
    }
    return `
      <div class="kicker-upper" style="color:var(--accent);">${escHtml(dispName)} \u00B7 Live Preview</div>
      <div class="preview-pills-row">
        <span class="preview-mini-pill">\u2609\uFE0E ${escHtml(bodies.sun.signLabel)} Sun</span>
        <span class="preview-mini-pill">\u263D\uFE0E ${escHtml(bodies.moon.signLabel)} Moon (\u00B16\u00B0)</span>
        <span class="preview-mini-pill">Solar Whole-Sign</span>
      </div>
    `;
  }

  if (!d.timeStr || !/^\d{1,2}:\d{2}$/.test(d.timeStr.trim())) {
    return `<div>Enter your Birth Time (or check "Unknown time") to calculate your Rising sign.</div>`;
  }
  const hasCoords = (d.cityResolved || d.hasManualCoords) && d.lat !== null && d.lon !== null;
  if (!hasCoords) {
    return `<div>Pick your Birth City so timezone and Rising degree resolve automatically.</div>`;
  }
  const resolved = resolveBirthUtc({
    dateStr: d.dateStr,
    timeStr: d.timeStr,
    timeUnknown: false,
    ianaTz: d.ianaTz || "UTC",
    manualOffsetMinutes: d.manualOffsetMinutes,
    manualTzCode: d.manualTzCode || ""
  });
  const bodies = computeBodies(Astronomy, resolved.utcDate, appData.chironTable);
  if (d.houseSystem === "magi") {
    const helio = computeHelioBodies(Astronomy, resolved.utcDate, appData.chironTable, bodies);
    return `
      <div class="kicker-upper" style="color:var(--accent);">${escHtml(dispName)} \u00B7 ${escHtml(formatFriendlyTime(d.timeStr))} (${escHtml(resolved.shortTzTag || resolved.offsetLabel)})</div>
      <div class="preview-pills-row">
        <span class="preview-mini-pill">\u2609\uFE0E ${escHtml(bodies.sun.signLabel)} Sun</span>
        <span class="preview-mini-pill">\u263D\uFE0E ${escHtml(bodies.moon.signLabel)} Moon</span>
        <span class="preview-mini-pill">\u2295\uFE0E ${escHtml(helio.earth.signLabel)} Earth</span>
      </div>
    `;
  }
  const houses = computeAnglesAndHouses(Astronomy, resolved.utcDate, {
    latDeg: Number(d.lat),
    lonEastDeg: Number(d.lon),
    houseSystem: d.houseSystem || "placidus",
    timeUnknown: false,
    bodies
  });
  return `
    <div class="kicker-upper" style="color:var(--accent);">${escHtml(dispName)} \u00B7 ${escHtml(formatFriendlyTime(d.timeStr))} (${escHtml(resolved.shortTzTag || resolved.offsetLabel)})</div>
    <div class="preview-pills-row">
      <span class="preview-mini-pill">\u2609\uFE0E ${escHtml(bodies.sun.signLabel)} Sun</span>
      <span class="preview-mini-pill">\u263D\uFE0E ${escHtml(bodies.moon.signLabel)} Moon</span>
      <span class="preview-mini-pill">\u2197 ${escHtml(houses.ascItem.signLabel)} Rising</span>
    </div>
  `;
}

function refreshModalDynamicState() {
  const d = getActiveDraft();
  if (!d) return;

  const timeEl = document.getElementById("inpTime");
  const timeHint = document.getElementById("timeHintText");
  const cityBlock = document.getElementById("cityFieldBlock");
  if (timeEl) {
    timeEl.disabled = Boolean(d.timeUnknown);
    timeEl.style.opacity = d.timeUnknown ? "0.45" : "1";
  }
  if (timeHint) {
    const effectiveHouseSys = state.modalMode === "couple" && state.modalSlot === "b"
      ? (state.draftA?.houseSystem || state.inputA?.houseSystem || d.houseSystem || "placidus")
      : (d.houseSystem || "placidus");
    timeHint.textContent = d.timeUnknown
      ? (effectiveHouseSys === "magi"
          ? "Exact birth time is needed for Placidus houses. Magi Geometry uses zero houses, so planets and Sun-centered coordinates stay exact."
          : "Exact birth time is needed for Placidus houses, so Solar Whole-Sign houses are used without guessing a Rising sign.")
      : "Birth-certificate time (double-check AM vs. PM).";
  }
  if (cityBlock) {
    cityBlock.classList.toggle("hidden", Boolean(d.timeUnknown));
  }

  const tabA = document.getElementById("modalSlotBtnA");
  const tabB = document.getElementById("modalSlotBtnB");
  if (tabA) tabA.textContent = `1. ${state.draftA.label.trim() || "Person 1"}`;
  if (tabB) tabB.textContent = `2. ${state.draftB.label.trim() || "Person 2"}`;

  const cityStatus = document.getElementById("cityStatusLine");
  if (cityStatus) {
    if (!appData.citiesLoaded) {
      cityStatus.className = "city-status-pending";
      cityStatus.textContent = "Loading 32,500-city directory...";
    } else if (d.cityResolved && d.cityLabel) {
      cityStatus.className = "city-status-ok";
      cityStatus.textContent = `\u2713 ${d.cityLabel} (${Number(d.lat).toFixed(2)}\u00B0, ${Number(d.lon).toFixed(2)}\u00B0)`;
    } else if (d.hasManualCoords && d.lat !== null && d.lon !== null) {
      cityStatus.className = "city-status-ok";
      cityStatus.textContent = `\u2713 Custom coordinates: ${Number(d.lat).toFixed(2)}\u00B0, ${Number(d.lon).toFixed(2)}\u00B0`;
    } else if (String(d.cityLabel || "").trim().length >= 2 && searchCities(d.cityLabel, appData.cities, 1).length === 0) {
      cityStatus.className = "city-status-pending";
      cityStatus.textContent = "Town not found: pick a nearby city in your birth timezone, or enter Latitude & Longitude in More Options.";
    } else {
      cityStatus.className = "city-status-pending";
      cityStatus.textContent = "Start typing a town or city (5,000+ pop) and pick from the list.";
    }
  }

  const hasValidDate = Boolean(d.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(d.dateStr));
  const resolvedUtc = hasValidDate
    ? resolveBirthUtc({
        dateStr: d.dateStr,
        timeStr: d.timeStr || "12:00",
        timeUnknown: d.timeUnknown,
        ianaTz: d.ianaTz || "UTC",
        manualOffsetMinutes: d.manualOffsetMinutes,
        manualTzCode: d.manualTzCode || ""
      })
    : null;

  const tzConfirmEl = document.getElementById("tzConfirmLine");
  if (tzConfirmEl) {
    if (d.manualOffsetMinutes !== null) {
      const manOpt = findManualTimezoneOption(d.manualTzCode, d.manualOffsetMinutes);
      const manText = manOpt ? manOpt.label : (resolvedUtc?.humanTzLabel || "Manual Offset");
      tzConfirmEl.innerHTML = `Timezone set manually: <strong>${escHtml(manText)}</strong>`;
      tzConfirmEl.classList.remove("hidden");
    } else if (d.cityResolved && d.ianaTz && resolvedUtc) {
      tzConfirmEl.innerHTML = `Timezone set automatically from city &amp; date: <strong>${escHtml(resolvedUtc.humanTzLabel)}</strong>`;
      tzConfirmEl.classList.remove("hidden");
    } else if (d.cityResolved && d.ianaTz) {
      tzConfirmEl.textContent = "City matched; enter your Birth Date above so Standard or Daylight Saving Time sets automatically.";
      tzConfirmEl.classList.remove("hidden");
    } else if (d.hasManualCoords && !d.cityResolved) {
      tzConfirmEl.textContent = "Custom coordinates entered: select your birth timezone below.";
      tzConfirmEl.classList.remove("hidden");
    } else {
      tzConfirmEl.textContent = "";
      tzConfirmEl.classList.add("hidden");
    }
  }

  const forceManualForCoords = Boolean(d.hasManualCoords && !d.cityResolved && !d.ianaTz);
  const showManualDrawer = Boolean(state.showManualTzOverride || d.manualOffsetMinutes !== null || forceManualForCoords);

  const tzDrawerEl = document.getElementById("tzManualDrawer");
  if (tzDrawerEl) tzDrawerEl.classList.toggle("hidden", !showManualDrawer);
  const tzAdjustRowEl = document.getElementById("tzAdjustRow");
  if (tzAdjustRowEl) tzAdjustRowEl.classList.toggle("hidden", forceManualForCoords);
  const tzToggleBtn = document.getElementById("tzManualToggleBtn");
  if (tzToggleBtn) {
    tzToggleBtn.textContent = showManualDrawer
      ? "Hide manual timezone options"
      : "Adjust timezone or Daylight Saving manually";
  }
  const tzResetBtn = document.getElementById("tzResetAutoBtn");
  if (tzResetBtn) tzResetBtn.classList.toggle("hidden", d.manualOffsetMinutes === null || forceManualForCoords);

  const utcWarn = document.getElementById("utcWarningNote");
  if (utcWarn) {
    const showWarn = Boolean(
      resolvedUtc &&
      (resolvedUtc.isPre1970 || resolvedUtc.isAmbiguousFold) &&
      !d.timeUnknown &&
      d.manualOffsetMinutes === null &&
      (d.cityResolved || d.ianaTz)
    );
    if (showWarn && resolvedUtc.isPre1970) {
      utcWarn.textContent = "Before 1970, local Daylight Saving rules varied by town rather than following uniform statewide dates. We applied the regional historical record above; if your birth certificate notes a specific Standard or Daylight time, you can adjust it manually.";
      utcWarn.classList.remove("hidden");
    } else if (showWarn && resolvedUtc.isAmbiguousFold) {
      utcWarn.textContent = "Clocks shifted for Daylight Saving Time on this date. If your birth took place right around the overnight clock change, you can confirm Standard or Daylight time manually.";
      utcWarn.classList.remove("hidden");
    } else {
      utcWarn.textContent = "";
      utcWarn.classList.add("hidden");
    }
  }

  const wingEl = document.getElementById("inpWing");
  if (wingEl) {
    const coreKey = String(d.ennCore || "");
    if (wingEl.getAttribute("data-for-core") !== coreKey) {
      wingEl.setAttribute("data-for-core", coreKey);
      const wings = d.ennCore && ENNEAGRAM_CORES[d.ennCore] ? ENNEAGRAM_CORES[d.ennCore].wings : [];
      wingEl.disabled = wings.length === 0;
      wingEl.innerHTML = [
        `<option value="">Balanced / Unspecified</option>`,
        ...wings.map(w => `<option value="${w}" ${d.ennWing === w ? "selected" : ""}>${w} \u00B7 ${escHtml(WING_HINTS[w])}</option>`)
      ].join("");
    }
  }

  const errEl = document.getElementById("modalErrorBanner");
  if (errEl) {
    if (state.modalError) {
      errEl.textContent = state.modalError;
      errEl.classList.remove("hidden");
    } else {
      errEl.classList.add("hidden");
    }
  }

  const previewEl = document.getElementById("liveModalPreview");
  if (previewEl) {
    previewEl.innerHTML = renderLiveModalPreviewHtml(d);
  }
}

function renderSetupModal() {
  const wrap = document.getElementById("setupModalWrap");
  updateBodyScrollLock();
  if (!state.modalOpen) {
    wrap.classList.add("hidden");
    wrap.innerHTML = "";
    return;
  }
  wrap.classList.remove("hidden");

  const d = getActiveDraft();
  const selectedTzOpt = findManualTimezoneOption(d.manualTzCode, d.manualOffsetMinutes);
  const wingChoices = d.ennCore && ENNEAGRAM_CORES[d.ennCore]
    ? ENNEAGRAM_CORES[d.ennCore].wings
    : [];

  const nameFieldTitle = state.modalMode === "couple"
    ? (state.modalSlot === "b" ? "Person 2 Name" : "Person 1 Name")
    : "Your Name (kept local)";

  const savedPeople = state.savedPeople || [];
  const modalRosterRow = state.modalMode === "couple" && state.modalSlot === "b"
    ? `<div class="stack-xs" style="margin-top:8px;">
        <div class="roster-chip-wrap">
          ${savedPeople.map(person => `
            <button type="button" data-modal-action="pick-modal-person" data-pid="${escAttr(person.id)}"
              class="roster-chip ${state.modalPersonId === person.id ? "active" : ""}">
              <span>${escHtml(person.input?.label || "Person")}</span>
            </button>
          `).join("")}
          <button type="button" data-modal-action="new-modal-person" class="roster-chip ${!state.modalPersonId ? "active" : ""}">
            + New Person
          </button>
        </div>
      </div>`
    : "";

  const slotTabsHtml = state.modalMode === "couple"
    ? `<div class="seg-clean" style="margin-top:8px;">
        <button id="modalSlotBtnA" type="button" data-modal-action="slot" data-slot="a" class="seg-clean-btn ${state.modalSlot === "a" ? "active" : ""}">
          1. ${escHtml(state.draftA.label.trim() || "Person 1")}
        </button>
        <button id="modalSlotBtnB" type="button" data-modal-action="slot" data-slot="b" class="seg-clean-btn ${state.modalSlot === "b" ? "active" : ""}">
          2. ${escHtml(state.draftB.label.trim() || "Person 2")}
        </button>
      </div>
      ${modalRosterRow}`
    : "";

  wrap.innerHTML = `
    <div class="modal-backdrop" data-modal-action="backdrop">
      <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="modalHeading">
        <div class="modal-sheet-header">
          <div class="sheet-grabber" aria-hidden="true"></div>
          <div class="flex-between">
            <div>
              <h2 id="modalHeading" class="editorial-serif" style="margin:0;font-size:1.38rem;">Profile Settings</h2>
              <p class="subtitle-muted" style="font-size:0.81rem;margin-top:2px;">Adjust your profile details or layers anytime. Everything stays local.</p>
            </div>
            <div class="flex-wrap-gap">
              <button type="button" data-modal-action="close" class="btn-icon-circle" aria-label="Close">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></svg>
              </button>
            </div>
          </div>
        </div>

        <div class="modal-scroll-body stack-md">
          <div class="onboarding-pill" style="padding:9px 14px;">
            <span style="font-size:0.8rem;">Want scenario quizzes or a fresh guided walkthrough?</span>
            <button type="button" data-modal-action="launch-wizard-from-modal" class="btn-text-link" style="font-size:0.8rem;">Open Guided Setup &rarr;</button>
          </div>

          <div class="flex-between">
            <div>
              <div class="seg-clean">
                <button type="button" data-modal-action="mode" data-mode="solo" class="seg-clean-btn ${state.modalMode === "solo" ? "active" : ""}">Solo (1 Person)</button>
                <button type="button" data-modal-action="mode" data-mode="couple" class="seg-clean-btn ${state.modalMode === "couple" ? "active" : ""}">Two People</button>
              </div>
              ${slotTabsHtml}
            </div>
            ${state.modalMode === "couple"
              ? `<div class="seg-clean seg-couple" role="group" aria-label="Relationship Lens">
                  ${Object.values(RELATIONSHIP_CONTEXTS).map(rc => `
                    <button type="button" data-modal-action="set-modal-rel-ctx" data-ctx="${rc.id}"
                      class="seg-clean-btn ${state.modalRelationshipContext === rc.id ? "active" : ""}">
                      ${escHtml(rc.label)}
                    </button>
                  `).join("")}
                </div>`
              : ""}
          </div>

          <!-- Section 1: Birth Details -->
          <div class="stack-sm">
            <div class="flex-between">
              <div class="kicker-upper">1. Birth Details</div>
              <label style="font-size:0.75rem;color:var(--ink-muted);cursor:pointer;display:flex;align-items:center;gap:5px;">
                <input id="inpBirthSkipped" type="checkbox" ${d.birthSkipped ? "checked" : ""} />
                <span>Skip birth chart (Personality Only)</span>
              </label>
            </div>
            <div class="form-grid-2">
              <div style="grid-column: 1 / -1;">
                <label class="field-label" for="inpLabel">${escHtml(nameFieldTitle)}</label>
                <input id="inpLabel" type="text" maxlength="32" autocomplete="given-name"
                  placeholder="First name or nickname..." value="${escAttr(d.label)}" class="input-box" />
              </div>

              <div class="${d.birthSkipped ? "hidden" : ""}">
                <label class="field-label" for="inpDate">Birth Date</label>
                <input id="inpDate" type="date" min="1920-01-01" max="2035-12-31" value="${escAttr(d.dateStr)}" class="input-box" />
              </div>

              <div class="${d.birthSkipped ? "hidden" : ""}">
                <div class="flex-between" style="margin-bottom:5px;">
                  <label class="field-label" for="inpTime" style="margin:0;">Birth Time</label>
                  <label style="font-size:0.75rem;color:var(--accent);cursor:pointer;display:flex;align-items:center;gap:5px;">
                    <input id="inpTimeUnknown" type="checkbox" ${d.timeUnknown ? "checked" : ""} />
                    <span>Unknown time</span>
                  </label>
                </div>
                <input id="inpTime" type="time" value="${escAttr(d.timeStr)}" ${d.timeUnknown ? "disabled" : ""} class="input-box" style="${d.timeUnknown ? "opacity:0.45;" : ""}" />
                <div id="timeHintText" class="field-hint"></div>
              </div>

              <div id="cityFieldBlock" class="${d.timeUnknown || d.birthSkipped ? "hidden" : ""}" style="grid-column: 1 / -1;">
                <label class="field-label" for="inpCity">Birth City</label>
                <div class="city-dropdown">
                  <input id="inpCity" type="text" autocomplete="off" placeholder="City or town &amp; state/country (e.g. Chicago, IL)..."
                    value="${escAttr(d.cityLabel)}" class="input-box" />
                  <div id="cityResultsBox" class="city-results hidden"></div>
                </div>
                <div id="cityStatusLine" class="city-status-pending"></div>
                <div id="tzConfirmLine" class="tz-confirm-line hidden"></div>
                <div id="tzAdjustRow" style="margin-top:6px;">
                  <button id="tzManualToggleBtn" type="button" data-modal-action="toggle-manual-tz" class="tz-adjust-link">
                    Adjust timezone or Daylight Saving manually
                  </button>
                </div>
                <div id="tzManualDrawer" class="tz-manual-drawer hidden">
                  <div class="flex-between" style="margin-bottom:6px;">
                    <label class="field-label" for="inpManualUtc" style="margin:0;">Birth Timezone &amp; Daylight Saving</label>
                    <button id="tzResetAutoBtn" type="button" data-modal-action="reset-auto-tz" class="tz-adjust-link hidden">
                      Use city &amp; date automatically
                    </button>
                  </div>
                  <select id="inpManualUtc" class="select-box" style="font-size:0.86rem;">
                    <option id="utcAutoOpt" value="" ${d.manualOffsetMinutes === null ? "selected" : ""}>Use city &amp; date automatically</option>
                    ${MANUAL_TIMEZONE_GROUPS.map(grp => `
                      <optgroup label="${escAttr(grp.group)}">
                        ${grp.options.map(o => `<option value="${escAttr(o.code)}" ${d.manualOffsetMinutes !== null && selectedTzOpt?.code === o.code ? "selected" : ""}>${escHtml(o.label)}</option>`).join("")}
                      </optgroup>
                    `).join("")}
                  </select>
                </div>
                <div id="utcWarningNote" class="tz-historical-note hidden"></div>
              </div>
            </div>
          </div>

          <!-- Section 2: Optional Personality Type -->
          <div class="divider-top stack-sm">
            <div class="kicker-upper">2. Personality Type (Optional)</div>
            <div class="form-grid-2">
              <div>
                <div class="flex-between" style="margin-bottom:5px;">
                  <label class="field-label" for="inpMbti" style="margin:0;">Myers-Briggs</label>
                  ${state.modalSlot === "a"
                    ? `<button type="button" data-modal-action="launch-modal-quiz" data-kind="mbti" class="btn-text-link" style="font-size:0.75rem;color:var(--air);">
                        Find mine (${ASSESSMENT_COUNTS.mbti.shortRange})
                      </button>`
                    : ""}
                </div>
                <select id="inpMbti" class="select-box">
                  <option value="">Skip Myers-Briggs</option>
                  ${Object.values(MBTI_TYPES).map(m => `<option value="${m.code}" ${d.mbti === m.code ? "selected" : ""}>${m.code} \u00B7 ${escHtml(m.title)}</option>`).join("")}
                </select>
              </div>

              <div>
                <div class="flex-between" style="margin-bottom:5px;">
                  <label class="field-label" for="inpEnnCore" style="margin:0;">Enneagram Type</label>
                  ${state.modalSlot === "a"
                    ? `<button type="button" data-modal-action="launch-modal-quiz" data-kind="enneagram" class="btn-text-link" style="font-size:0.75rem;color:var(--air);">
                        Find mine (${ASSESSMENT_COUNTS.enneagram.shortRange})
                      </button>`
                    : ""}
                </div>
                <select id="inpEnnCore" class="select-box">
                  <option value="">Skip Enneagram</option>
                  ${Object.values(ENNEAGRAM_CORES).map(e => `<option value="${e.num}" ${Number(d.ennCore) === e.num ? "selected" : ""}>${escHtml(e.name)}</option>`).join("")}
                </select>
              </div>
            </div>
          </div>

          <!-- Section 3: More Options -->
          <details class="accordion-card" style="padding:12px 16px;border-radius:16px;box-shadow:none;background:var(--surface-soft);">
            <summary style="font-size:0.84rem;">More Options (Chart System, Wing, Instincts &amp; Backup)</summary>
            <div class="form-grid-2" style="margin-top:12px;">
              <div>
                <label class="field-label" for="inpHouseSys">Chart System</label>
                <select id="inpHouseSys" class="select-box">
                  <option value="placidus" ${d.houseSystem === "placidus" || !d.houseSystem ? "selected" : ""}>Placidus</option>
                  <option value="whole-sign" ${d.houseSystem === "whole-sign" ? "selected" : ""}>Whole-Sign</option>
                  <option value="magi" ${d.houseSystem === "magi" ? "selected" : ""}>Magi Geometry (3D &amp; Helio)</option>
                </select>
              </div>

              <div>
                <label class="field-label" for="inpWing">Enneagram Wing</label>
                <select id="inpWing" data-for-core="${escAttr(d.ennCore || "")}" class="select-box" ${wingChoices.length ? "" : "disabled"}>
                  <option value="">Balanced / Unspecified</option>
                  ${wingChoices.map(w => `<option value="${w}" ${d.ennWing === w ? "selected" : ""}>${w} \u00B7 ${escHtml(WING_HINTS[w])}</option>`).join("")}
                </select>
              </div>

              <div>
                <div class="flex-between" style="margin-bottom:5px;">
                  <label class="field-label" for="inpInstinct" style="margin:0;">Instinctual Drives</label>
                  ${state.modalSlot === "a"
                    ? `<button type="button" data-modal-action="launch-modal-quiz" data-kind="instinct" class="btn-text-link" style="font-size:0.75rem;color:var(--air);">
                        Find mine (${ASSESSMENT_COUNTS.instinct.shortRange})
                      </button>`
                    : ""}
                </div>
                <select id="inpInstinct" class="select-box">
                  <option value="">Skip Instinctual Drives</option>
                  ${Object.values(INSTINCT_STACKS).map(i => `<option value="${i.code}" ${d.instinct === i.code ? "selected" : ""}>${escHtml(i.label)}</option>`).join("")}
                </select>
              </div>

              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div>
                  <label class="field-label" for="inpLat">Latitude</label>
                  <input id="inpLat" type="number" step="0.0001" min="-89" max="89" placeholder="41.8781"
                    value="${d.lat !== null && d.lat !== undefined ? escAttr(d.lat) : ""}" class="input-box" />
                </div>
                <div>
                  <label class="field-label" for="inpLon">Longitude</label>
                  <input id="inpLon" type="number" step="0.0001" min="-180" max="180" placeholder="-87.6298"
                    value="${d.lon !== null && d.lon !== undefined ? escAttr(d.lon) : ""}" class="input-box" />
                </div>
              </div>
            </div>
            <div class="divider-top flex-wrap-gap" style="margin-top:12px;">
              <input id="modalRestoreFileInput" type="file" accept=".json,application/json" class="hidden" />
              <button type="button" data-modal-action="trigger-restore-modal" class="btn-quiet-sm">Restore Backup (.json)</button>
              <button type="button" data-modal-action="download-backup-modal" class="btn-quiet-sm">Download Backup (.json)</button>
            </div>
          </details>

          <div id="liveModalPreview" class="preview-banner"></div>
          <div id="modalErrorBanner" class="error-banner hidden" role="alert"></div>
        </div>

        <div class="modal-sticky-footer">
          <button type="button" data-modal-action="clear-storage" class="btn-quiet-sm" style="color:var(--fire);">
            Clear Saved
          </button>
          <div class="flex-wrap-gap">
            ${state.modalMode === "couple" && state.modalSlot === "a"
              ? `<button type="button" data-modal-action="slot" data-slot="b" class="btn-quiet">Next: Person 2 &rarr;</button>`
              : ""}
            <button type="button" data-modal-action="save-generate" class="btn-primary">
              Generate ${state.modalMode === "couple" ? "Couple Almanac" : "My Almanac"}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  wireModalInputs();
  refreshModalDynamicState();
  requestAnimationFrame(() => syncAllSlidingThumbs());
}

function syncDraftFromDom() {
  const d = getActiveDraft();
  if (!d) return;
  const lblEl = document.getElementById("inpLabel");
  const skipEl = document.getElementById("inpBirthSkipped");
  const dateEl = document.getElementById("inpDate");
  const timeEl = document.getElementById("inpTime");
  const unkEl = document.getElementById("inpTimeUnknown");
  const mbtiEl = document.getElementById("inpMbti");
  const ennEl = document.getElementById("inpEnnCore");
  const wingEl = document.getElementById("inpWing");
  const instEl = document.getElementById("inpInstinct");
  const hsEl = document.getElementById("inpHouseSys");
  const latEl = document.getElementById("inpLat");
  const lonEl = document.getElementById("inpLon");
  const utcEl = document.getElementById("inpManualUtc");

  if (lblEl) d.label = lblEl.value;
  if (skipEl) {
    const prevSkip = d.birthSkipped;
    d.birthSkipped = skipEl.checked;
    if (prevSkip !== d.birthSkipped) {
      renderSetupModal();
      return;
    }
  }
  if (dateEl) d.dateStr = dateEl.value;
  if (timeEl) d.timeStr = timeEl.value;
  if (unkEl) d.timeUnknown = unkEl.checked;
  if (mbtiEl) d.mbti = mbtiEl.value;
  let coreChanged = false;
  if (ennEl) {
    const newCore = ennEl.value ? Number(ennEl.value) : null;
    if (newCore !== d.ennCore) {
      coreChanged = true;
      d.ennCore = newCore;
      if (d.ennWing && (!newCore || !ENNEAGRAM_CORES[newCore].wings.includes(d.ennWing))) {
        d.ennWing = "";
      }
    }
  }
  if (wingEl && !wingEl.disabled && !coreChanged) d.ennWing = wingEl.value;
  if (instEl) d.instinct = instEl.value;
  if (hsEl) d.houseSystem = hsEl.value;

  if (latEl && lonEl) {
    if (latEl.value !== "" && lonEl.value !== "") {
      d.lat = Number(latEl.value);
      d.lon = Number(lonEl.value);
    } else if (!d.cityResolved) {
      d.lat = null;
      d.lon = null;
    }
  }
  if (utcEl) {
    const rawTzVal = utcEl.value;
    if (!rawTzVal) {
      d.manualOffsetMinutes = null;
      d.manualTzCode = "";
    } else {
      const parts = rawTzVal.split("|");
      d.manualTzCode = rawTzVal;
      d.manualOffsetMinutes = Number(parts[1]);
    }
  }
  d.isSample = false;
}

let pointerInCityMenu = false;

function renderCityDropdown(resultsBox, matches) {
  state.cityDropdownMatches = matches;
  if (!matches.length) {
    resultsBox.classList.add("hidden");
    resultsBox.innerHTML = "";
    return;
  }
  state.cityHighlightIdx = Math.max(0, Math.min(state.cityHighlightIdx, matches.length - 1));
  resultsBox.innerHTML = matches
    .map(
      (m, idx) => `
      <button type="button" class="city-option ${idx === state.cityHighlightIdx ? "highlighted" : ""}" data-city-idx="${idx}">
        <div style="font-weight:600;">${escHtml(m.full)}</div>
        <div style="font-size:0.72rem;color:var(--ink-muted);">${escHtml(m.tz)} \u00B7 ${m.lat.toFixed(2)}\u00B0, ${m.lon.toFixed(2)}\u00B0</div>
      </button>
    `
    )
    .join("");
  resultsBox.classList.remove("hidden");

  resultsBox.querySelectorAll("[data-city-idx]").forEach(btn => {
    btn.addEventListener("pointerdown", ev => {
      pointerInCityMenu = true;
      if (ev.pointerType === "mouse") {
        ev.preventDefault();
      }
      setTimeout(() => { pointerInCityMenu = false; }, 350);
    });
    btn.addEventListener("click", ev => {
      ev.preventDefault();
      pointerInCityMenu = false;
      const picked = state.cityDropdownMatches[Number(btn.getAttribute("data-city-idx"))];
      if (!picked) return;
      selectCityMatch(picked);
    });
  });
}

function selectCityMatch(picked) {
  const d = getActiveDraft();
  if (!d || !picked) return;
  applyPickedCityToDraft(d, picked);
  state.modalError = "";
  const cityInp = document.getElementById("inpCity");
  const latInp = document.getElementById("inpLat");
  const lonInp = document.getElementById("inpLon");
  const utcSel = document.getElementById("inpManualUtc");
  const resultsBox = document.getElementById("cityResultsBox");
  if (cityInp) cityInp.value = picked.full;
  if (latInp) latInp.value = String(picked.lat);
  if (lonInp) lonInp.value = String(picked.lon);
  if (utcSel) utcSel.value = "";
  if (resultsBox) resultsBox.classList.add("hidden");
  refreshModalDynamicState();
}

function wireModalInputs() {
  const allIds = [
    "inpLabel", "inpBirthSkipped", "inpDate", "inpTime", "inpTimeUnknown",
    "inpManualUtc", "inpMbti", "inpEnnCore", "inpWing", "inpInstinct", "inpHouseSys"
  ];
  for (const id of allIds) {
    const el = document.getElementById(id);
    if (!el) continue;
    const handler = () => {
      state.modalError = "";
      syncDraftFromDom();
      refreshModalDynamicState();
    };
    el.addEventListener("input", handler);
    el.addEventListener("change", handler);
  }

  const restoreInp = document.getElementById("modalRestoreFileInput");
  if (restoreInp) {
    restoreInp.addEventListener("change", () => {
      const file = restoreInp.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = parsePassportBackup(String(reader.result || ""));
        if (!res.ok) {
          showToast(res.error || "Invalid backup file.");
          return;
        }
        state.modalOpen = false;
        renderSetupModal();
        state.viewMode = "almanac";
        state.isSamplePreview = false;
        state.isSharedPreview = false;
        state.mode = res.passport.mode;
        state.relationshipContext = res.passport.relationshipContext;
        state.theme = res.passport.theme;
        state.inputA = res.passport.inputA;
        state.inputB = res.passport.inputB;
        state.provenanceA = res.passport.provenanceA;
        state.provenanceB = res.passport.provenanceB;
        state.savedPeople = res.passport.savedPeople || [];
        state.activePersonId = res.passport.activePersonId || null;
        state.tab = state.mode === "couple" ? "synastry" : state.inputA?.birthSkipped ? "wiring" : "wheel";
        recomputeAllAndSynthesize({ save: true });
        showToast("Restored Profile Passport from backup.");
      };
      reader.readAsText(file);
    });
  }

  for (const id of ["inpLat", "inpLon"]) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.addEventListener("input", () => {
      const d = getActiveDraft();
      const latEl = document.getElementById("inpLat");
      const lonEl = document.getElementById("inpLon");
      if (d && latEl && lonEl && latEl.value !== "" && lonEl.value !== "") {
        d.lat = Number(latEl.value);
        d.lon = Number(lonEl.value);
        d.hasManualCoords = true;
        d.cityResolved = false;
      }
      state.modalError = "";
      refreshModalDynamicState();
    });
  }

  const cityInp = document.getElementById("inpCity");
  const resultsBox = document.getElementById("cityResultsBox");
  if (cityInp && resultsBox) {
    resultsBox.addEventListener("pointerdown", () => {
      pointerInCityMenu = true;
      setTimeout(() => { pointerInCityMenu = false; }, 350);
    });

    cityInp.addEventListener("input", async () => {
      const d = getActiveDraft();
      d.cityLabel = cityInp.value;
      d.cityResolved = false;
      d.hasManualCoords = false;
      state.modalError = "";
      state.cityHighlightIdx = 0;
      if (!appData.citiesLoaded) {
        refreshModalDynamicState();
        await ensureCitiesLoaded();
      }
      const matches = searchCities(cityInp.value, appData.cities, 8);
      renderCityDropdown(resultsBox, matches);
      refreshModalDynamicState();
    });

    cityInp.addEventListener("keydown", ev => {
      if (!state.cityDropdownMatches.length || resultsBox.classList.contains("hidden")) return;
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        state.cityHighlightIdx = (state.cityHighlightIdx + 1) % state.cityDropdownMatches.length;
        renderCityDropdown(resultsBox, state.cityDropdownMatches);
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        state.cityHighlightIdx = (state.cityHighlightIdx - 1 + state.cityDropdownMatches.length) % state.cityDropdownMatches.length;
        renderCityDropdown(resultsBox, state.cityDropdownMatches);
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        const picked = state.cityDropdownMatches[state.cityHighlightIdx] || state.cityDropdownMatches[0];
        if (picked) selectCityMatch(picked);
      }
    });

    cityInp.addEventListener("blur", () => {
      const blurredDraft = getActiveDraft();
      setTimeout(() => {
        if (pointerInCityMenu) return;
        if (!document.body.contains(cityInp)) {
          tryAutoResolveDraftCity(blurredDraft, { updateDom: false });
          return;
        }
        resultsBox.classList.add("hidden");
        tryAutoResolveDraftCity(blurredDraft, { updateDom: true });
        refreshModalDynamicState();
      }, 150);
    });
  }
}

// ============================================================================
// Master Render & Event Wiring
// ============================================================================

function wireTransitDateScrubber() {
  const inp = document.getElementById("transitDateInput");
  if (!inp) return;
  inp.addEventListener("change", () => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(inp.value)) {
      state.transitDateStr = inp.value;
      state.transitUseNow = false;
      recomputeTransitsSync();
      updateTransitsInPlace();
    }
  });
}

function renderAll({ animateStage = false } = {}) {
  if (state.viewMode !== "onboarding" && !state.profileA) {
    startOnboardingFlow({ step: "welcome", slot: "a", forceMode: "solo", returnView: "onboarding" });
  }
  renderHeader();
  if (state.viewMode === "onboarding") {
    renderOnboardingScreen();
    return;
  }
  const onboardingEl = document.getElementById("onboardingView");
  if (onboardingEl && !onboardingEl.classList.contains("hidden")) {
    renderOnboardingScreen();
  }

  const profile = getActiveProfile();
  const main = document.getElementById("mainView");
  if (state.tab === "wheel") {
    main.innerHTML = renderWheelTab(profile);
  } else if (state.tab === "transits") {
    main.innerHTML = renderTransitsTab();
    wireTransitDateScrubber();
  } else if (state.tab === "wiring") {
    main.innerHTML = renderWiringTab(profile);
  } else if (state.tab === "houses") {
    main.innerHTML = renderHousesOrMagiTab(profile);
  } else {
    main.innerHTML = renderSynastryTab();
  }

  if (animateStage && !prefersReducedMotion()) {
    main.classList.remove("stage-enter");
    void main.offsetWidth;
    main.classList.add("stage-enter");
  }
  attachWheelTooltips();
  requestAnimationFrame(() => syncAllSlidingThumbs());
}

function closeSetupModalAnimated() {
  const wrap = document.getElementById("setupModalWrap");
  const backdrop = wrap?.querySelector(".modal-backdrop");
  if (!backdrop || prefersReducedMotion()) {
    state.modalOpen = false;
    renderSetupModal();
    return;
  }
  backdrop.classList.add("closing");
  setTimeout(() => {
    state.modalOpen = false;
    renderSetupModal();
  }, 140);
}

function setupGlobalEvents() {
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => syncAllSlidingThumbs(), 80);
  });

  document.addEventListener("keydown", ev => {
    if (ev.key !== "Escape") return;
    if (state.modalOpen) {
      closeSetupModalAnimated();
    } else if (_drawerOpen) {
      closeDetailDrawer();
    } else if (_profilePopoverOpen) {
      closeProfilePopover();
    } else if (state.showWheelOptions) {
      state.showWheelOptions = false;
      updateWheelSelectionInPlace();
    }
  });

  document.addEventListener("click", ev => {
    const modalBtn = ev.target.closest("[data-modal-action]");
    if (modalBtn) {
      const act = modalBtn.getAttribute("data-modal-action");
      if (act === "backdrop" && ev.target !== modalBtn) return;
      if (act === "close" || act === "backdrop") {
        closeSetupModalAnimated();
        return;
      }
      if (act === "launch-wizard-from-modal") {
        syncDraftFromDom();
        const seedA = cloneObj(state.draftA);
        const seedB = cloneObj(state.draftB);
        state.modalOpen = false;
        renderSetupModal();
        startOnboardingFlow({
          step: state.modalSlot === "b" ? "rel_context" : "name",
          slot: state.modalSlot,
          subMode: "choose",
          fromExisting: Boolean(state.inputA),
          forceMode: state.modalMode,
          seedDraftA: seedA,
          seedDraftB: seedB,
          seedProvB: cloneObj(state.modalProvB),
          editingPersonId: state.modalSlot === "b" ? state.modalPersonId : null,
          seedRelationshipContext: state.modalRelationshipContext,
          returnView: "almanac"
        });
        renderAll();
        return;
      }
      if (act === "launch-modal-quiz") {
        syncDraftFromDom();
        const seedA = cloneObj(state.draftA);
        const seedB = cloneObj(state.draftB);
        const k = modalBtn.getAttribute("data-kind") || "mbti";
        state.modalOpen = false;
        renderSetupModal();
        startOnboardingFlow({
          step: k,
          slot: state.modalSlot,
          subMode: "quiz",
          fromExisting: Boolean(state.inputA),
          forceMode: state.modalMode,
          seedDraftA: seedA,
          seedDraftB: seedB,
          seedProvB: cloneObj(state.modalProvB),
          editingPersonId: state.modalSlot === "b" ? state.modalPersonId : null,
          seedRelationshipContext: state.modalRelationshipContext,
          returnView: "almanac",
          returnAfterConfirm: Boolean(state.inputA)
        });
        renderAll();
        return;
      }
      if (act === "pick-modal-person") {
        syncDraftFromDom();
        const pid = modalBtn.getAttribute("data-pid");
        const found = (state.savedPeople || []).find(p => p.id === pid);
        if (found) {
          state.modalPersonId = found.id;
          state.draftB = cloneObj(found.input);
          state.modalProvB = cloneObj(found.provenance || createEmptyProvenance());
          state.modalRelationshipContext = normalizeRelationshipContext(found.relationshipContext);
          renderSetupModal();
        }
        return;
      }
      if (act === "new-modal-person") {
        syncDraftFromDom();
        state.modalPersonId = null;
        state.draftB = cleanBlankDraft();
        state.modalProvB = createEmptyProvenance();
        renderSetupModal();
        return;
      }
      if (act === "trigger-restore-modal") {
        document.getElementById("modalRestoreFileInput")?.click();
        return;
      }
      if (act === "set-modal-rel-ctx") {
        state.modalRelationshipContext = normalizeRelationshipContext(modalBtn.getAttribute("data-ctx"));
        renderSetupModal();
        return;
      }
      if (act === "download-backup-modal") {
        syncDraftFromDom();
        const json = serializePassportBackup({
          mode: state.modalMode,
          relationshipContext: state.modalRelationshipContext,
          theme: state.theme,
          inputA: state.draftA,
          inputB: state.modalMode === "couple" ? state.draftB : null,
          provenanceA: state.provenanceA,
          provenanceB: state.modalMode === "couple" ? state.modalProvB : createEmptyProvenance(),
          savedPeople: state.savedPeople,
          activePersonId: state.modalPersonId
        });
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "meridian_passport_backup.json";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast("Downloaded Passport JSON backup.");
        return;
      }
      if (act === "mode") {
        syncDraftFromDom();
        tryAutoResolveDraftCity(getActiveDraft());
        state.modalError = "";
        state.modalMode = modalBtn.getAttribute("data-mode") === "couple" ? "couple" : "solo";
        if (state.modalMode === "solo") state.modalSlot = "a";
        renderSetupModal();
        return;
      }
      if (act === "slot") {
        syncDraftFromDom();
        tryAutoResolveDraftCity(getActiveDraft());
        state.modalError = "";
        state.modalSlot = modalBtn.getAttribute("data-slot") === "b" ? "b" : "a";
        renderSetupModal();
        return;
      }
      if (act === "toggle-manual-tz") {
        state.showManualTzOverride = !state.showManualTzOverride;
        refreshModalDynamicState();
        return;
      }
      if (act === "reset-auto-tz") {
        const d = getActiveDraft();
        if (d) {
          d.manualOffsetMinutes = null;
          d.manualTzCode = "";
        }
        state.showManualTzOverride = false;
        const utcSel = document.getElementById("inpManualUtc");
        if (utcSel) utcSel.value = "";
        refreshModalDynamicState();
        return;
      }
      if (act === "toggle-mbti-helper") {
        syncDraftFromDom();
        state.showMbtiHelper = !state.showMbtiHelper;
        renderSetupModal();
        return;
      }
      if (act === "pick-finder-type") {
        syncDraftFromDom();
        const code = modalBtn.getAttribute("data-code") || "";
        if (MBTI_TYPES[code]) {
          getActiveDraft().mbti = code;
          state.showMbtiHelper = false;
          renderSetupModal();
        }
        return;
      }
      if (act === "clear-storage") {
        try {
          localStorage.removeItem(PASSPORT_STORAGE_KEY);
          localStorage.removeItem(STORAGE_KEY);
          localStorage.removeItem(LEGACY_STORAGE_KEY);
        } catch (_e) { /* noop */ }
        if (window.location.hash && window.location.protocol !== "file:") {
          history.replaceState(null, "", window.location.pathname + window.location.search);
        } else if (window.location.hash) {
          window.location.hash = "";
        }
        state.isSamplePreview = false;
        state.isSharedPreview = false;
        state.inputA = null;
        state.inputB = null;
        state.savedPeople = [];
        state.activePersonId = null;
        state.modalPersonId = null;
        state.modalRelationshipContext = "romantic";
        state.modalProvB = createEmptyProvenance();
        state.profileA = null;
        state.profileB = null;
        state.synastry = null;
        state.magiCouple = null;
        state.mode = "solo";
        state.activeSlot = "a";
        state.draftA = cleanBlankDraft();
        state.draftB = cleanBlankDraft();
        state.modalError = "";
        state.modalOpen = false;
        renderSetupModal();
        startOnboardingFlow({ step: "welcome", slot: "a", forceMode: "solo", returnView: "onboarding" });
        renderAll();
        showToast("Cleared saved profile.");
        return;
      }
      if (act === "save-generate") {
        syncDraftFromDom();
        tryAutoResolveDraftCity(state.draftA);
        if (state.modalMode === "couple") {
          tryAutoResolveDraftCity(state.draftB);
        }

        const errA = validateDraft(state.draftA, state.draftA.label.trim() || "Person 1");
        if (errA) {
          state.modalError = errA;
          if (state.modalSlot !== "a") {
            state.modalSlot = "a";
            renderSetupModal();
          } else {
            refreshModalDynamicState();
          }
          return;
        }

        if (state.modalMode === "couple") {
          const errB = validateDraft(state.draftB, state.draftB.label.trim() || "Person 2");
          if (errB) {
            state.modalError = errB;
            if (state.modalSlot !== "b") {
              state.modalSlot = "b";
              renderSetupModal();
            } else {
              refreshModalDynamicState();
            }
            return;
          }
        }

        const savedSlotB = state.modalMode === "couple" && state.modalSlot === "b";
        state.isSamplePreview = false;
        state.isSharedPreview = false;
        state.mode = state.modalMode;
        state.relationshipContext = normalizeRelationshipContext(state.modalRelationshipContext);
        state.inputA = cloneObj(state.draftA);
        state.inputA.label = resolveDisplayLabel(state.inputA, state.mode, "a");
        if (state.mode === "couple") {
          state.inputB = cloneObj(state.draftB);
          state.inputB.label = resolveDisplayLabel(state.inputB, "couple", "b");
          state.provenanceB = cloneObj(state.modalProvB || createEmptyProvenance());
          if (!state.inputA.birthSkipped && !state.inputB.birthSkipped) {
            state.inputB.houseSystem = state.inputA.houseSystem || "placidus";
          }
          const rec = createSavedPersonRecord({
            id: state.modalPersonId || undefined,
            input: state.inputB,
            provenance: state.provenanceB,
            relationshipContext: state.relationshipContext
          });
          state.savedPeople = upsertSavedPerson(state.savedPeople, rec);
          state.activePersonId = rec.id;
          state.modalPersonId = rec.id;
        } else {
          state.inputB = null;
          state.provenanceB = createEmptyProvenance();
        }
        state.activeSlot = "a";
        state.selectedId = state.inputA.houseSystem === "magi" && state.magiFrame === "helio" ? "earth" : "sun";
        if (savedSlotB || (state.inputA.birthSkipped && state.tab !== "synastry")) {
          state.tab = state.inputA.birthSkipped ? "wiring" : "wheel";
        }
        state.modalOpen = false;
        state.modalError = "";
        if (window.location.hash && window.location.protocol !== "file:") {
          history.replaceState(null, "", window.location.pathname + window.location.search);
        } else if (window.location.hash) {
          window.location.hash = "";
        }
        renderSetupModal();
        recomputeAllAndSynthesize({ save: true });
        if (savedSlotB) {
          window.scrollTo({ top: 0, behavior: "auto" });
          showToast(`Saved ${state.inputB.label} for Together Mode.`);
        }
        return;
      }
    }

    const actionEl = ev.target.closest("[data-action]");
    if (!actionEl) return;
    const action = actionEl.getAttribute("data-action");

    if (action === "toggle-profile-popover") {
      if (_profilePopoverOpen) closeProfilePopover();
      else openProfilePopover();
    } else if (action === "close-profile-popover") {
      closeProfilePopover();
    } else if (action === "close-detail-drawer") {
      closeDetailDrawer();
    } else if (action === "toggle-grid-drawer") {
      toggleGridDrawer(actionEl);
    } else if (action === "open-whole-portrait-drawer") {
      openWholePortraitDrawer(actionEl);
    } else if (action === "open-habit-drawer") {
      openHabitDetailDrawer(Number(actionEl.getAttribute("data-idx") || "0"), actionEl);
    } else if (action === "open-house-drawer") {
      openHouseDetailDrawer(actionEl.getAttribute("data-id") || "house-1", actionEl);
    } else if (action === "open-transit-drawer") {
      openTransitChapterDrawer(Number(actionEl.getAttribute("data-idx") || "0"), actionEl);
    } else if (action === "jump-to-wiring-from-drawer") {
      closeDetailDrawer();
      state.tab = "wiring";
      renderAll({ animateStage: true });
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    } else if (action === "open-fn-from-drawer") {
      openFnGuideDrawer(actionEl.getAttribute("data-fn") || "Ni", actionEl);
    } else if (action === "inspect-item-from-drawer") {
      const id = actionEl.getAttribute("data-id") || "sun";
      closeDetailDrawer();
      state.tab = "wheel";
      state.selectedId = id;
      if (id.startsWith("house-")) state.pickerGroup = "houses";
      else if (id.startsWith("pattern-") || id.startsWith("magi-")) state.pickerGroup = "patterns";
      else state.pickerGroup = "planets";
      renderAll({ animateStage: true });
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    } else if (action === "jump-transit-date-drawer") {
      const iso = actionEl.getAttribute("data-date");
      closeDetailDrawer();
      if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
        state.transitDateStr = iso;
        state.transitUseNow = false;
        recomputeTransitsSync();
        updateTransitsInPlace();
      }
    } else if (action === "open-modal") {
      openSetupModal();
    } else if (action === "select-roster-person") {
      closeProfilePopover({ silent: true });
      const pid = actionEl.getAttribute("data-pid");
      if (pid) selectActivePerson(pid);
    } else if (action === "add-roster-person" || action === "start-together-onboarding") {
      closeProfilePopover({ silent: true });
      startOnboardingFlow({
        step: "rel_context",
        slot: "b",
        subMode: "choose",
        fromExisting: Boolean(state.inputA),
        forceMode: "couple",
        editingPersonId: null,
        returnView: "almanac"
      });
      renderAll();
    } else if (action === "edit-roster-person") {
      closeProfilePopover({ silent: true });
      const pid = actionEl.getAttribute("data-pid") || state.activePersonId;
      const found = (state.savedPeople || []).find(p => p.id === pid);
      if (found) {
        startOnboardingFlow({
          step: "rel_context",
          slot: "b",
          subMode: "choose",
          fromExisting: Boolean(state.inputA),
          forceMode: "couple",
          editingPersonId: found.id,
          seedDraftB: cloneObj(found.input),
          seedProvB: cloneObj(found.provenance || createEmptyProvenance()),
          seedRelationshipContext: found.relationshipContext,
          returnView: "almanac"
        });
        renderAll();
      }
    } else if (action === "remove-roster-person") {
      const pid = actionEl.getAttribute("data-pid") || state.activePersonId;
      if (!pid) return;
      const removed = (state.savedPeople || []).find(p => p.id === pid);
      state.savedPeople = removeSavedPerson(state.savedPeople, pid);
      if (state.activePersonId === pid) {
        const nextPerson = state.savedPeople[0] || null;
        if (nextPerson) {
          selectActivePerson(nextPerson.id);
        } else {
          state.activePersonId = null;
          state.mode = "solo";
          state.inputB = null;
          state.provenanceB = createEmptyProvenance();
          recomputeAllAndSynthesize({ save: true });
        }
      } else {
        persistState();
        renderAll();
      }
      if (removed) showToast(`Removed ${removed.input?.label || "person"} from saved list.`);
    } else if (action === "launch-onboarding") {
      closeProfilePopover({ silent: true });
      startOnboardingFlow({
        step: "name",
        slot: "a",
        subMode: "choose",
        fromExisting: Boolean(state.inputA),
        forceMode: state.mode,
        returnView: "almanac"
      });
      renderAll();
    } else if (action === "launch-onboarding-step" || action === "launch-onboarding-quiz") {
      closeProfilePopover({ silent: true });
      const isQuizLaunch = action === "launch-onboarding-quiz";
      const targetStep = actionEl.getAttribute("data-step") || (isQuizLaunch ? "mbti" : "birth_date");
      const slot = state.mode === "couple" && state.activeSlot === "b" ? "b" : "a";
      const isSlotB = slot === "b";
      const activePerson = isSlotB
        ? (state.savedPeople || []).find(p => p.id === state.activePersonId) || null
        : null;
      const rawDraftB = isSlotB ? (activePerson?.input || state.inputB || null) : null;
      const rawProvB = isSlotB ? (activePerson?.provenance || state.provenanceB || null) : null;
      const sub = isQuizLaunch
        ? (targetStep === "birth" || targetStep === "birth_date" ? "choose" : (isSlotB ? "manual" : "quiz"))
        : "choose";
      startOnboardingFlow({
        step: targetStep,
        slot,
        subMode: sub,
        fromExisting: Boolean(state.inputA),
        forceMode: state.mode,
        editingPersonId: isSlotB ? (activePerson?.id || state.activePersonId || null) : null,
        seedDraftB: rawDraftB ? cloneObj(rawDraftB) : null,
        seedProvB: rawProvB ? cloneObj(rawProvB) : null,
        seedRelationshipContext: isSlotB
          ? (activePerson?.relationshipContext || state.relationshipContext)
          : state.relationshipContext,
        returnView: "almanac",
        returnAfterConfirm: Boolean(state.inputA) && isQuizLaunch && targetStep !== "birth" && targetStep !== "birth_date"
      });
      renderAll();
    } else if (action === "set-rel-context") {
      const nextCtx = normalizeRelationshipContext(actionEl.getAttribute("data-ctx"));
      if (nextCtx === state.relationshipContext) return;
      state.relationshipContext = nextCtx;
      state.relCrossKeyA = "";
      state.relCrossKeyB = "";
      if (state.activePersonId) {
        state.savedPeople = (state.savedPeople || []).map(p =>
          p.id === state.activePersonId ? { ...p, relationshipContext: nextCtx } : p
        );
      }
      recomputeAllAndSynthesize({ save: true });
    } else if (action === "pick-self-preset") {
      const ka = actionEl.getAttribute("data-ka");
      const kb = actionEl.getAttribute("data-kb");
      if (ka && kb) {
        state.selfCrossKeyA = ka;
        state.selfCrossKeyB = kb;
        const lab = document.getElementById("selfCrossLab");
        const mount = document.getElementById("selfCrossResultMount");
        if (lab && mount) {
          lab.querySelectorAll("[data-action='pick-self-preset']").forEach(b => {
            b.classList.toggle("active", b.getAttribute("data-ka") === ka && b.getAttribute("data-kb") === kb);
          });
          lab.querySelectorAll("[data-rail='self-a'] .trait-pill").forEach(b => {
            b.classList.toggle("active", b.getAttribute("data-key") === ka);
          });
          lab.querySelectorAll("[data-rail='self-b'] .trait-pill").forEach(b => {
            b.classList.toggle("active-b", b.getAttribute("data-key") === kb);
          });
          swapWithCrossfade(mount, renderSelfCrossResultHtml(getActiveProfile()));
        } else {
          renderAll();
        }
      }
    } else if (action === "pick-self-trait") {
      const side = actionEl.getAttribute("data-side");
      const key = actionEl.getAttribute("data-key");
      if (!key) return;
      if (side === "a") state.selfCrossKeyA = key;
      else if (side === "b") state.selfCrossKeyB = key;
      const lab = document.getElementById("selfCrossLab");
      const mount = document.getElementById("selfCrossResultMount");
      if (lab && mount) {
        lab.querySelectorAll("[data-action='pick-self-preset']").forEach(b => {
          b.classList.toggle("active", b.getAttribute("data-ka") === state.selfCrossKeyA && b.getAttribute("data-kb") === state.selfCrossKeyB);
        });
        lab.querySelectorAll("[data-rail='self-a'] .trait-pill").forEach(b => {
          b.classList.toggle("active", b.getAttribute("data-key") === state.selfCrossKeyA);
        });
        lab.querySelectorAll("[data-rail='self-b'] .trait-pill").forEach(b => {
          b.classList.toggle("active-b", b.getAttribute("data-key") === state.selfCrossKeyB);
        });
        swapWithCrossfade(mount, renderSelfCrossResultHtml(getActiveProfile()));
      } else {
        renderAll();
      }
    } else if (action === "pick-rel-preset") {
      const ka = actionEl.getAttribute("data-ka");
      const kb = actionEl.getAttribute("data-kb");
      if (ka && kb) {
        state.relCrossKeyA = ka;
        state.relCrossKeyB = kb;
        const lab = document.getElementById("relCrossLab");
        const mount = document.getElementById("relCrossResultMount");
        if (lab && mount && state.profileA && state.profileB) {
          lab.querySelectorAll("[data-action='pick-rel-preset']").forEach(b => {
            b.classList.toggle("active", b.getAttribute("data-ka") === ka && b.getAttribute("data-kb") === kb);
          });
          lab.querySelectorAll("[data-rail='rel-a'] .trait-pill").forEach(b => {
            b.classList.toggle("active", b.getAttribute("data-key") === ka);
          });
          lab.querySelectorAll("[data-rail='rel-b'] .trait-pill").forEach(b => {
            b.classList.toggle("active-b", b.getAttribute("data-key") === kb);
          });
          swapWithCrossfade(mount, renderRelCrossResultHtml(state.profileA, state.profileB));
        } else {
          renderAll();
        }
      }
    } else if (action === "pick-rel-trait") {
      const side = actionEl.getAttribute("data-side");
      const key = actionEl.getAttribute("data-key");
      if (!key) return;
      if (side === "a") state.relCrossKeyA = key;
      else if (side === "b") state.relCrossKeyB = key;
      const lab = document.getElementById("relCrossLab");
      const mount = document.getElementById("relCrossResultMount");
      if (lab && mount && state.profileA && state.profileB) {
        lab.querySelectorAll("[data-action='pick-rel-preset']").forEach(b => {
          b.classList.toggle("active", b.getAttribute("data-ka") === state.relCrossKeyA && b.getAttribute("data-kb") === state.relCrossKeyB);
        });
        lab.querySelectorAll("[data-rail='rel-a'] .trait-pill").forEach(b => {
          b.classList.toggle("active", b.getAttribute("data-key") === state.relCrossKeyA);
        });
        lab.querySelectorAll("[data-rail='rel-b'] .trait-pill").forEach(b => {
          b.classList.toggle("active-b", b.getAttribute("data-key") === state.relCrossKeyB);
        });
        swapWithCrossfade(mount, renderRelCrossResultHtml(state.profileA, state.profileB));
      } else {
        renderAll();
      }
    } else if (action === "set-mode") {
      const targetMode = actionEl.getAttribute("data-mode");
      if (targetMode === state.mode) return;
      closeProfilePopover({ silent: true });
      if (targetMode === "couple") {
        const activePerson = (state.savedPeople || []).find(p => p.id === state.activePersonId) || state.savedPeople?.[0] || null;
        if (activePerson) {
          selectActivePerson(activePerson.id);
          return;
        }
        startOnboardingFlow({
          step: "rel_context",
          slot: "b",
          subMode: "choose",
          fromExisting: Boolean(state.inputA),
          forceMode: "couple",
          editingPersonId: null,
          returnView: "almanac"
        });
        renderAll();
        return;
      }
      state.mode = "solo";
      state.inputB = null;
      state.provenanceB = createEmptyProvenance();
      if (state.tab === "synastry") state.tab = state.profileA?.isTypologyOnly ? "wiring" : "wheel";
      recomputeAllAndSynthesize({ save: true });
    } else if (action === "set-chart-system") {
      const nextSys = actionEl.getAttribute("data-sys") || "placidus";
      if (state.inputA) state.inputA.houseSystem = nextSys;
      if (state.inputB) state.inputB.houseSystem = nextSys;
      if (nextSys !== "magi") state.magiFrame = "geo";
      state.selectedId = remapSelectionForModeChange(state.selectedId, nextSys, state.magiFrame, getActiveProfile());
      recomputeAllAndSynthesize({ save: true });
    } else if (action === "set-magi-frame") {
      const nextFrame = actionEl.getAttribute("data-frame") === "helio" ? "helio" : "geo";
      state.magiFrame = nextFrame;
      state.selectedId = remapSelectionForModeChange(state.selectedId, "magi", nextFrame, getActiveProfile());
      renderAll({ animateStage: false });
    } else if (action === "toggle-wheel-options") {
      state.showWheelOptions = !state.showWheelOptions;
      updateWheelSelectionInPlace();
    } else if (action === "switch-slot") {
      const slot = actionEl.getAttribute("data-slot");
      if (slot && slot !== state.activeSlot) {
        state.activeSlot = slot;
        renderAll({ animateStage: true });
      }
    } else if (action === "toggle-theme") {
      state.theme = state.theme === "night" ? "parchment" : "night";
      persistState();
      renderHeader();
      requestAnimationFrame(() => syncAllSlidingThumbs());
    } else if (action === "copy-share") {
      closeProfilePopover({ silent: true });
      if (!state.inputA) {
        showToast("Create a profile first to generate a shareable link.");
        return;
      }
      const hash = encodeShareFragment(state.mode, state.inputA, state.inputB, state.relationshipContext);
      const url = window.location.protocol === "file:"
        ? `${window.location.href.split("#")[0]}${hash}`
        : `${window.location.origin}${window.location.pathname}${hash}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
          showToast("Copied shareable link.");
        });
      } else {
        window.location.hash = hash;
        showToast("Updated URL bar with shareable link.");
      }
    } else if (action === "set-tab") {
      closeProfilePopover({ silent: true });
      const nextTab = actionEl.getAttribute("data-tab") || "wheel";
      if (nextTab === state.tab) return;
      state.tab = nextTab;
      renderAll({ animateStage: true });
    } else if (action === "select-item") {
      const id = actionEl.getAttribute("data-id") || "sun";
      state.selectedId = id;
      if (id.startsWith("house-")) state.pickerGroup = "houses";
      else if (id.startsWith("pattern-") || id.startsWith("magi-")) state.pickerGroup = "patterns";
      else state.pickerGroup = "planets";
      updateWheelSelectionInPlace();
    } else if (action === "inspect-item") {
      closeProfilePopover({ silent: true });
      const id = actionEl.getAttribute("data-id") || "sun";
      const wasWheel = state.tab === "wheel";
      state.tab = "wheel";
      state.selectedId = id;
      if (id.startsWith("house-")) state.pickerGroup = "houses";
      else if (id.startsWith("pattern-") || id.startsWith("magi-")) state.pickerGroup = "patterns";
      else state.pickerGroup = "planets";
      if (wasWheel) {
        updateWheelSelectionInPlace();
        const card = document.getElementById("inspectorCard");
        if (card) card.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
      } else {
        renderAll({ animateStage: true });
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      }
    } else if (action === "inspect-geo-item") {
      closeProfilePopover({ silent: true });
      const wasWheel = state.tab === "wheel" && state.magiFrame === "geo";
      state.tab = "wheel";
      state.magiFrame = "geo";
      state.selectedId = actionEl.getAttribute("data-id") || "sun";
      state.pickerGroup = "planets";
      if (wasWheel) {
        updateWheelSelectionInPlace();
        const card = document.getElementById("inspectorCard");
        if (card) card.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
      } else {
        renderAll({ animateStage: !wasWheel });
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      }
    } else if (action === "inspect-helio-item") {
      closeProfilePopover({ silent: true });
      const wasWheelHelio = state.tab === "wheel" && state.magiFrame === "helio";
      state.tab = "wheel";
      state.magiFrame = "helio";
      state.selectedId = actionEl.getAttribute("data-id") || "earth";
      state.pickerGroup = "planets";
      if (wasWheelHelio) {
        updateWheelSelectionInPlace();
        const card = document.getElementById("inspectorCard");
        if (card) card.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
      } else {
        renderAll({ animateStage: true });
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      }
    } else if (action === "open-helio-wheel") {
      state.tab = "wheel";
      state.magiFrame = "helio";
      state.selectedId = "earth";
      state.pickerGroup = "planets";
      renderAll({ animateStage: true });
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    } else if (action === "jump-fn-guide") {
      const fnCode = actionEl.getAttribute("data-fn") || "Ni";
      openFnGuideDrawer(fnCode, actionEl);
    } else if (action === "switch-to-item") {
      const slot = actionEl.getAttribute("data-slot") || "a";
      const id = actionEl.getAttribute("data-id") || "sun";
      state.activeSlot = slot;
      state.tab = "wheel";
      state.selectedId = id;
      if (id.startsWith("house-")) state.pickerGroup = "houses";
      else if (id.startsWith("pattern-") || id.startsWith("magi-")) state.pickerGroup = "patterns";
      else state.pickerGroup = "planets";
      renderAll({ animateStage: true });
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    } else if (action === "aspect-filter") {
      state.aspectFilter = actionEl.getAttribute("data-filter") || "patterns";
      updateWheelSelectionInPlace();
    } else if (action === "picker-group") {
      state.pickerGroup = actionEl.getAttribute("data-group") || "planets";
      updateWheelSelectionInPlace();
    } else if (action === "select-synastry") {
      state.synastryId = actionEl.getAttribute("data-id") || "syn-1";
      renderAll();
    } else if (action === "set-transit-slot") {
      state.transitCoupleSlot = actionEl.getAttribute("data-slot") || "a";
      updateTransitsInPlace();
    } else if (action === "jump-transit-today") {
      state.transitUseNow = true;
      state.transitDateStr = formatLocalIsoDate(new Date());
      recomputeTransitsSync();
      updateTransitsInPlace();
    } else if (action === "jump-transit-date") {
      const iso = actionEl.getAttribute("data-date");
      if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
        state.transitDateStr = iso;
        state.transitUseNow = false;
        recomputeTransitsSync();
        updateTransitsInPlace();
      }
    } else if (action === "step-transit-days") {
      const deltaDays = Number(actionEl.getAttribute("data-days") || "0");
      const cur = resolveTransitTargetDate(state.transitDateStr, { useNow: false });
      const next = new Date(cur.getTime() + deltaDays * 86400000);
      const clampedY = Math.max(1920, Math.min(2040, next.getFullYear()));
      next.setFullYear(clampedY);
      state.transitDateStr = formatLocalIsoDate(next);
      state.transitUseNow = false;
      recomputeTransitsSync();
      updateTransitsInPlace();
    }
  });
}

async function initApp() {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch (_e) { /* noop */ }

  if (globalThis.__PRELOADED_DATA__?.chironTable) {
    appData.chironTable = globalThis.__PRELOADED_DATA__.chironTable;
  } else {
    const chironResp = await fetch("./data/chiron_1920_2040.json");
    appData.chironTable = await chironResp.json();
  }

  setupOnboardingEvents({
    render: () => renderAll({ animateStage: true }),
    showToast,
    exitOnboardingToAlmanac: () => {
      if (!state.profileA) {
        state.viewMode = "onboarding";
        startOnboardingFlow({ step: "welcome", slot: "a", forceMode: "solo", returnView: "onboarding" });
        renderAll();
        return;
      }
      state.viewMode = "almanac";
      state.mode = state.profileB ? "couple" : "solo";
      if (!state.profileB && state.tab === "synastry") state.tab = state.profileA.isTypologyOnly ? "wiring" : "wheel";
      renderAll({ animateStage: true });
    },
    commitOnboardingPassport: ({ mode, relationshipContext, inputA, inputB, provenanceA, provenanceB }) => {
      state.viewMode = "almanac";
      state.isSamplePreview = false;
      state.isSharedPreview = false;
      state.mode = mode === "couple" && inputB ? "couple" : "solo";
      state.relationshipContext = normalizeRelationshipContext(relationshipContext);
      state.inputA = inputA;
      state.inputA.label = resolveDisplayLabel(state.inputA, state.mode, "a");
      if (mode === "couple" && inputB) {
        state.inputB = inputB;
        state.inputB.label = resolveDisplayLabel(state.inputB, "couple", "b");
        if (!state.inputA.birthSkipped && !state.inputB.birthSkipped) {
          state.inputB.houseSystem = state.inputA.houseSystem || "placidus";
        }
        const rec = createSavedPersonRecord({
          id: state.activePersonId || undefined,
          input: state.inputB,
          provenance: provenanceB,
          relationshipContext: state.relationshipContext
        });
        state.savedPeople = upsertSavedPerson(state.savedPeople, rec);
        state.activePersonId = rec.id;
      } else {
        state.inputB = null;
      }
      state.provenanceA = provenanceA || createEmptyProvenance();
      state.provenanceB = provenanceB || createEmptyProvenance();
      state.activeSlot = "a";
      state.tab = state.mode === "couple"
        ? "synastry"
        : state.inputA.birthSkipped
          ? "wiring"
          : "wheel";
      state.selectedId = state.inputA.houseSystem === "magi" && state.magiFrame === "helio" ? "earth" : "sun";
      if (window.location.hash && window.location.protocol !== "file:") {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      } else if (window.location.hash) {
        window.location.hash = "";
      }
      recomputeAllAndSynthesize({ save: true });
      showToast("Saved Profile Passport locally.");
    },
    commitPersonBAndReturnHome,
    applyImportedPassport: passport => {
      state.viewMode = "almanac";
      state.isSamplePreview = false;
      state.isSharedPreview = false;
      state.mode = passport.mode;
      state.relationshipContext = passport.relationshipContext;
      state.theme = passport.theme;
      state.inputA = passport.inputA;
      state.inputB = passport.inputB;
      state.provenanceA = passport.provenanceA;
      state.provenanceB = passport.provenanceB;
      state.savedPeople = passport.savedPeople || [];
      state.activePersonId = passport.activePersonId || null;
      state.tab = state.mode === "couple" ? "synastry" : state.inputA.birthSkipped ? "wiring" : "wheel";
      recomputeAllAndSynthesize({ save: true });
      showToast("Restored Profile Passport from backup.");
    }
  });

  setupGlobalEvents();

  // Priority 1: #v1= shared URL fragment
  const shared = decodeShareFragment(window.location.hash);
  if (shared) {
    state.viewMode = "almanac";
    state.isSamplePreview = false;
    state.isSharedPreview = true;
    state.mode = shared.mode;
    state.relationshipContext = shared.relationshipContext || "romantic";
    state.inputA = shared.inputA;
    state.inputB = shared.inputB;
    if (state.mode === "couple") state.tab = "synastry";
    else if (state.inputA?.birthSkipped) state.tab = "wiring";
    await recomputeAllAndSynthesize({ save: false });
    return;
  }

  // Priority 2: Valid user-saved v1 Passport or migrated v2 localStorage profile
  const savedPassport = loadSavedPassport();
  if (savedPassport) {
    state.viewMode = "almanac";
    state.isSamplePreview = false;
    state.isSharedPreview = false;
    state.mode = savedPassport.mode;
    state.relationshipContext = savedPassport.relationshipContext;
    state.theme = savedPassport.theme;
    state.inputA = savedPassport.inputA;
    state.inputB = savedPassport.inputB;
    state.provenanceA = savedPassport.provenanceA;
    state.provenanceB = savedPassport.provenanceB;
    state.savedPeople = savedPassport.savedPeople || [];
    state.activePersonId = savedPassport.activePersonId || null;
    if (state.inputA?.birthSkipped && state.tab !== "synastry") state.tab = "wiring";
    await recomputeAllAndSynthesize({ save: false });
    return;
  }

  // Priority 3: First-time visitor -> Welcome Splash Page (no sample profile fallback)
  state.isSamplePreview = false;
  state.isSharedPreview = false;
  state.mode = "solo";
  state.inputA = null;
  state.inputB = null;
  state.profileA = null;
  state.profileB = null;
  state.synthStatus = "ready";
  startOnboardingFlow({ step: "welcome", slot: "a", forceMode: "solo", returnView: "onboarding" });
  renderAll();
}

initApp();

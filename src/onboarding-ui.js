// Full-Screen Guided Onboarding Studio & Profile Passport Wizard for Meridian:
// Welcome Splash -> One Question at a Time (Relationship Context -> Name -> Birth Date ->
// Birth Time -> Birth City -> Sky Lens -> MBTI -> Enneagram -> Instincts -> Passport Summary).

import {
  ASSESSMENT_COUNTS,
  ENNEAGRAM_CORE_SCENARIOS,
  ENNEAGRAM_TIEBREAKER_ID,
  ENNEAGRAM_WING_SCENARIOS,
  INSTINCT_SCENARIOS,
  MBTI_SCENARIOS,
  buildEnneagramTiebreakerQuestion,
  getActiveMbtiScenarios,
  needsEnneagramTiebreaker,
  scoreEnneagramCore,
  scoreEnneagramWing,
  scoreInstinctAssessment,
  scoreMbtiAssessment
} from "./assessments.js";
import { matchBestCity, searchCities } from "./cities-search.js";
import {
  MANUAL_TIMEZONE_GROUPS,
  computeBodies,
  findManualTimezoneOption,
  resolveBirthUtc
} from "./ephemeris.js";
import { computeAnglesAndHouses } from "./houses.js";
import {
  createEmptyInputDraft,
  createEmptyProvenance,
  hasAtLeastOneActiveMetric,
  hasValidBirthInput,
  normalizeRelationshipContext,
  parsePassportBackup,
  serializePassportBackup
} from "./passport.js";
import {
  appData,
  ensureCitiesLoaded,
  formatFriendlyDate,
  formatFriendlyTime,
  resolveDisplayLabel,
  state
} from "./state.js";
import {
  ENNEAGRAM_CORES,
  INSTINCT_DRIVE_META,
  INSTINCT_STACKS,
  MBTI_TYPES,
  RELATIONSHIP_CONTEXTS,
  SYSTEM_EXPLAINERS,
  WING_HINTS
} from "./typology.js";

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

function getObDraft(slot = state.onboarding.slot) {
  if (!state.onboarding.draftA) state.onboarding.draftA = createEmptyInputDraft();
  if (!state.onboarding.draftB) state.onboarding.draftB = createEmptyInputDraft();
  return state.onboarding.mode === "couple" && slot === "b"
    ? state.onboarding.draftB
    : state.onboarding.draftA;
}

function getObProv(slot = state.onboarding.slot) {
  return state.onboarding.mode === "couple" && slot === "b"
    ? state.onboarding.provB
    : state.onboarding.provA;
}

function normalizeObStep(rawStep) {
  if (!rawStep || rawStep === "birth") return "birth_date";
  return rawStep;
}

export function startOnboardingFlow({
  step = "welcome",
  slot = "a",
  subMode = "choose",
  fromExisting = false,
  forceMode = null,
  returnView = "almanac",
  seedDraftA = null,
  seedDraftB = null,
  seedProvB = null,
  editingPersonId = null,
  seedRelationshipContext = null,
  returnAfterConfirm = false
} = {}) {
  const ob = state.onboarding;
  ob.step = normalizeObStep(step);
  ob.slot = slot;
  ob.mode = forceMode || (state.mode === "couple" ? "couple" : "solo");
  if (ob.mode === "couple" && ob.slot === "b" && ob.step === "lens") {
    ob.step = "mbti";
  }
  const isPersonBAssess = ob.mode === "couple" && ob.slot === "b" && (ob.step === "mbti" || ob.step === "enneagram" || ob.step === "instinct");
  ob.subMode = isPersonBAssess ? "manual" : subMode;
  ob.editingPersonId = editingPersonId || null;
  ob.relationshipContext = normalizeRelationshipContext(seedRelationshipContext || state.relationshipContext);
  ob.error = "";
  ob.showManualTz = false;
  ob.quizCursor = 0;
  ob.quizAnswers = {};
  ob.tiebreakerQuestion = null;
  ob.wingCursor = 0;
  ob.wingCore = null;
  ob.wingAnswers = {};
  ob.quizResult = null;
  ob.manualReturnSubMode = "choose";
  ob.selectedManualCore = null;
  ob.selectedManualWing = "";
  ob.returnView = returnView;
  ob.returnAfterConfirm = Boolean(returnAfterConfirm);
  _obShowAdvancedGeo = false;

  if (seedDraftA) {
    ob.draftA = cloneObj(seedDraftA);
    ob.provA = cloneObj(state.provenanceA || createEmptyProvenance());
  } else if (fromExisting && state.inputA) {
    ob.draftA = cloneObj(state.inputA);
    ob.provA = cloneObj(state.provenanceA || createEmptyProvenance());
  } else if (!ob.draftA || ob.step === "welcome") {
    ob.draftA = createEmptyInputDraft();
    ob.provA = createEmptyProvenance();
  }

  if (seedDraftB) {
    ob.draftB = cloneObj(seedDraftB);
    ob.provB = cloneObj(seedProvB || state.provenanceB || createEmptyProvenance());
  } else if (ob.mode === "couple" && ob.slot === "b" && !ob.editingPersonId) {
    ob.draftB = createEmptyInputDraft();
    ob.provB = createEmptyProvenance();
  } else if (fromExisting && state.inputB) {
    ob.draftB = cloneObj(state.inputB);
    ob.provB = cloneObj(state.provenanceB || createEmptyProvenance());
  } else if (!ob.draftB || ob.step === "welcome") {
    ob.draftB = createEmptyInputDraft();
    ob.provB = createEmptyProvenance();
  }

  const activeDraft = getObDraft();
  if (ob.mode === "couple" && ob.slot === "b" && ob.draftB) {
    ob.draftB.houseSystem = ob.draftA?.houseSystem || state.inputA?.houseSystem || ob.draftB.houseSystem || "placidus";
  }
  if (activeDraft?.ennCore) {
    ob.selectedManualCore = activeDraft.ennCore;
    ob.selectedManualWing = activeDraft.ennWing || "";
  }

  state.viewMode = "onboarding";
  if (!appData.citiesLoaded) {
    ensureCitiesLoaded().then(() => {
      if (state.viewMode === "onboarding" && state.onboarding.step === "birth_city") {
        refreshOnboardingBirthDynamic();
      }
    });
  }
}

const OB_STEP_ORDER = {
  welcome: 0,
  rel_context: 1,
  name: 2,
  birth_date: 3,
  birth_time: 4,
  birth_city: 5,
  lens: 6,
  mbti: 7,
  enneagram: 8,
  instinct: 9,
  summary: 10
};

function getObFlowSequence(ob, d) {
  const isB = ob.mode === "couple" && ob.slot === "b";
  const seq = isB ? ["rel_context", "name", "birth_date"] : ["name", "birth_date"];
  if (!d?.birthSkipped) {
    seq.push("birth_time");
    if (!d?.timeUnknown) seq.push("birth_city");
    if (!isB) seq.push("lens");
  }
  seq.push("mbti", "enneagram", "instinct");
  if (!isB) seq.push("summary");
  return seq;
}

function getNextStepAfter(step, draft, ob = state.onboarding) {
  const isB = ob?.mode === "couple" && ob?.slot === "b";
  if (step === "rel_context") return "name";
  if (step === "name") return "birth_date";
  if (step === "birth_date") return draft.birthSkipped ? "mbti" : "birth_time";
  if (step === "birth_time") {
    if (draft.timeUnknown) return isB ? "mbti" : "lens";
    return "birth_city";
  }
  if (step === "birth_city") return isB ? "mbti" : "lens";
  if (step === "lens") return "mbti";
  if (step === "mbti") return "enneagram";
  if (step === "enneagram") return "instinct";
  return "summary";
}

function getPrevStepBefore(step, ob, d) {
  const isB = ob.mode === "couple" && ob.slot === "b";
  if (step === "rel_context") return state.profileA ? "__exit__" : "summary";
  if (step === "name") return isB ? "rel_context" : "welcome";
  if (step === "birth_date") return "name";
  if (step === "birth_time") return "birth_date";
  if (step === "birth_city") return "birth_time";
  if (step === "lens") return d.timeUnknown ? "birth_time" : "birth_city";
  if (step === "mbti") {
    if (d.birthSkipped) return "birth_date";
    if (isB) return d.timeUnknown ? "birth_time" : "birth_city";
    return "lens";
  }
  if (step === "enneagram") return "mbti";
  if (step === "instinct") return "enneagram";
  if (step === "summary") return "instinct";
  return "welcome";
}

let _obDir = "forward";
let _obLastStageKey = "";
let _obQuizMountedKind = "";
let _obShowAdvancedGeo = false;
let _obCityMatches = [];
let _obCityHighlightIdx = 0;

function syncObSegThumbs(rootEl) {
  if (!rootEl) return;
  const segs = rootEl.querySelectorAll(".seg-clean");
  segs.forEach(seg => {
    const activeBtn = seg.querySelector(".seg-clean-btn.active");
    if (!activeBtn) return;
    let thumb = seg.querySelector(".seg-thumb");
    if (!thumb) {
      thumb = document.createElement("span");
      thumb.className = "seg-thumb";
      thumb.setAttribute("aria-hidden", "true");
      seg.prepend(thumb);
    }
    const x = activeBtn.offsetLeft;
    const w = activeBtn.offsetWidth;
    if (w > 0) {
      thumb.style.setProperty("--thumb-x", `${x}px`);
      thumb.style.setProperty("--thumb-w", `${w}px`);
      if (seg.getAttribute("data-thumb-ready") !== "1") {
        requestAnimationFrame(() => seg.setAttribute("data-thumb-ready", "1"));
      }
    }
  });
}

function applyCityToObDraft(d, picked, { resetManualOffset = true } = {}) {
  if (!d || !picked) return;
  d.cityLabel = picked.full;
  d.lat = picked.lat;
  d.lon = picked.lon;
  d.ianaTz = picked.tz;
  d.cityResolved = true;
  d.hasManualCoords = false;
  d.birthSkipped = false;
  if (resetManualOffset) {
    d.manualOffsetMinutes = null;
    d.manualTzCode = "";
  }
}

function tryAutoResolveObCity(d, { updateDom = true } = {}) {
  if (!d || d.timeUnknown || d.cityResolved || d.hasManualCoords || !appData.citiesLoaded) return;
  const q = String(d.cityLabel || "").trim();
  if (q.length < 2) return;
  const match = matchBestCity(q, appData.cities);
  if (match) {
    applyCityToObDraft(d, match, { resetManualOffset: d.manualOffsetMinutes === null });
    if (updateDom) {
      const ci = document.getElementById("obInpCity");
      const la = document.getElementById("obInpLat");
      const lo = document.getElementById("obInpLon");
      const uc = document.getElementById("obInpManualUtc");
      if (ci) ci.value = match.full;
      if (la) la.value = String(match.lat);
      if (lo) lo.value = String(match.lon);
      if (uc && d.manualOffsetMinutes === null) uc.value = "";
    }
  }
}

function syncOnboardingBirthFromDom() {
  const step = state.onboarding.step;
  const d = getObDraft();
  if (!d) return;

  if (step === "name") {
    const lbl = document.getElementById("obInpLabel");
    if (lbl) d.label = lbl.value;
  } else if (step === "birth_date") {
    const dateEl = document.getElementById("obInpDate");
    if (dateEl) {
      d.dateStr = dateEl.value;
      if (d.dateStr) d.birthSkipped = false;
    }
  } else if (step === "birth_time") {
    const timeEl = document.getElementById("obInpTime");
    if (timeEl) d.timeStr = timeEl.value;
  } else if (step === "birth_city") {
    const latEl = document.getElementById("obInpLat");
    const lonEl = document.getElementById("obInpLon");
    const utcEl = document.getElementById("obInpManualUtc");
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
      if (!utcEl.value) {
        d.manualOffsetMinutes = null;
        d.manualTzCode = "";
      } else {
        const parts = utcEl.value.split("|");
        d.manualTzCode = utcEl.value;
        d.manualOffsetMinutes = Number(parts[1]);
      }
    }
  }
  d.isSample = false;
}

function validateObStep(step, d) {
  if (step === "birth_date") {
    if (!d.dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(d.dateStr)) {
      return "Enter a birth date, or skip Birth Sky below.";
    }
    const year = Number(d.dateStr.slice(0, 4));
    if (year < 1920 || year > 2035) {
      return "Birth year must be between 1920 and 2035.";
    }
    return "";
  }
  if (step === "birth_time") {
    if (!d.timeStr || !/^\d{1,2}:\d{2}$/.test(d.timeStr.trim())) {
      return "Enter a birth time, or choose 'I don't know the exact time'.";
    }
    return "";
  }
  if (step === "birth_city") {
    const hasCoords = (d.cityResolved || d.hasManualCoords) &&
      d.lat !== null && d.lon !== null &&
      Number.isFinite(Number(d.lat)) && Number.isFinite(Number(d.lon));
    if (!hasCoords) {
      return "Pick a birth city from the suggestions, or enter coordinates manually.";
    }
    if (d.hasManualCoords && !d.cityResolved && !d.ianaTz && d.manualOffsetMinutes === null) {
      return "Select a birth timezone when using custom Latitude and Longitude.";
    }
    return "";
  }
  return "";
}

function renderObLivePreviewHtml(d) {
  if (!d || d.birthSkipped || !d.dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(d.dateStr)) return "";
  const hasCoords = (d.cityResolved || d.hasManualCoords) && d.lat !== null && d.lon !== null;
  if (!hasCoords || !d.timeStr || !/^\d{1,2}:\d{2}$/.test(d.timeStr.trim())) return "";
  const dispName = resolveDisplayLabel(d, state.onboarding.mode, state.onboarding.slot);
  const Astronomy = globalThis.Astronomy || window.Astronomy;
  const res = resolveBirthUtc({
    dateStr: d.dateStr,
    timeStr: d.timeStr,
    timeUnknown: false,
    ianaTz: d.ianaTz || "UTC",
    manualOffsetMinutes: d.manualOffsetMinutes,
    manualTzCode: d.manualTzCode || ""
  });
  const bodies = computeBodies(Astronomy, res.utcDate, appData.chironTable);
  const houses = computeAnglesAndHouses(Astronomy, res.utcDate, {
    latDeg: Number(d.lat),
    lonEastDeg: Number(d.lon),
    houseSystem: d.houseSystem || "placidus",
    timeUnknown: false,
    bodies
  });
  return `
    <div class="preview-banner">
      <div class="kicker-upper" style="color:var(--accent);">${escHtml(dispName)} \u00B7 ${escHtml(formatFriendlyTime(d.timeStr))} (${escHtml(res.shortTzTag || res.offsetLabel)})</div>
      <div class="preview-pills-row">
        <span class="preview-mini-pill">\u2609\uFE0E ${escHtml(bodies.sun.signLabel)} Sun</span>
        <span class="preview-mini-pill">\u263D\uFE0E ${escHtml(bodies.moon.signLabel)} Moon</span>
        <span class="preview-mini-pill">\u2197 ${escHtml(houses.ascItem.signLabel)} Rising</span>
      </div>
    </div>
  `;
}

function refreshOnboardingBirthDynamic() {
  const ob = state.onboarding;
  const d = getObDraft();
  if (!d) return;

  const errEl = document.getElementById("obErrorBanner");
  if (errEl) {
    if (ob.error) {
      errEl.textContent = ob.error;
      errEl.classList.remove("hidden");
    } else {
      errEl.classList.add("hidden");
    }
  }

  if (ob.step !== "birth_city") return;

  const cityStatus = document.getElementById("obCityStatusLine");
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
    } else {
      cityStatus.className = "city-status-pending";
      cityStatus.textContent = "Start typing a town or city (5,000+ pop) and pick from the list.";
    }
  }

  const hasDate = Boolean(d.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(d.dateStr));
  const resolvedUtc = hasDate
    ? resolveBirthUtc({
        dateStr: d.dateStr,
        timeStr: d.timeStr || "12:00",
        timeUnknown: d.timeUnknown,
        ianaTz: d.ianaTz || "UTC",
        manualOffsetMinutes: d.manualOffsetMinutes,
        manualTzCode: d.manualTzCode || ""
      })
    : null;

  const tzConfirm = document.getElementById("obTzConfirmLine");
  if (tzConfirm) {
    if (d.manualOffsetMinutes !== null) {
      const manOpt = findManualTimezoneOption(d.manualTzCode, d.manualOffsetMinutes);
      tzConfirm.innerHTML = `Timezone set manually: <strong>${escHtml(manOpt ? manOpt.label : (resolvedUtc?.humanTzLabel || "Manual"))}</strong>`;
      tzConfirm.classList.remove("hidden");
    } else if (d.cityResolved && d.ianaTz && resolvedUtc) {
      tzConfirm.innerHTML = `Timezone resolved automatically: <strong>${escHtml(resolvedUtc.humanTzLabel)}</strong>`;
      tzConfirm.classList.remove("hidden");
    } else if (d.hasManualCoords && !d.cityResolved) {
      tzConfirm.textContent = "Custom coordinates entered: pick the birth timezone below.";
      tzConfirm.classList.remove("hidden");
    } else {
      tzConfirm.textContent = "";
      tzConfirm.classList.add("hidden");
    }
  }

  const forceMan = Boolean(d.hasManualCoords && !d.cityResolved && !d.ianaTz);
  if (forceMan && !_obShowAdvancedGeo) {
    _obShowAdvancedGeo = true;
    const dr = document.getElementById("obTzCoordDrawer");
    const trig = dr?.querySelector(".grid-drawer-trigger");
    if (dr) dr.classList.add("is-open");
    if (trig) trig.setAttribute("aria-expanded", "true");
  }

  const rstBtn = document.getElementById("obTzResetAutoBtn");
  if (rstBtn) rstBtn.classList.toggle("hidden", d.manualOffsetMinutes === null || forceMan);

  const utcWarn = document.getElementById("obUtcWarningNote");
  if (utcWarn) {
    const showWarn = Boolean(
      resolvedUtc && (resolvedUtc.isPre1970 || resolvedUtc.isAmbiguousFold) &&
      !d.timeUnknown && d.manualOffsetMinutes === null && (d.cityResolved || d.ianaTz)
    );
    if (showWarn && resolvedUtc.isPre1970) {
      utcWarn.textContent = "Before 1970, local Daylight Saving rules varied by town. We applied the regional historical record above; adjust manually if your record specifies otherwise.";
      utcWarn.classList.remove("hidden");
    } else if (showWarn && resolvedUtc.isAmbiguousFold) {
      utcWarn.textContent = "Clocks shifted for Daylight Saving Time on this date. Confirm Standard or Daylight time manually if born right around the change.";
      utcWarn.classList.remove("hidden");
    } else {
      utcWarn.textContent = "";
      utcWarn.classList.add("hidden");
    }
  }

  const preview = document.getElementById("obLivePreview");
  if (preview) preview.innerHTML = renderObLivePreviewHtml(d);
}

// ============================================================================
// Persistent Top Bar & Continuous Progress
// ============================================================================

function computeTopBarMeta() {
  const ob = state.onboarding;
  const d = getObDraft();
  const isWelcome = ob.step === "welcome";
  const seq = getObFlowSequence(ob, d);
  const idx = Math.max(0, seq.indexOf(ob.step));
  const ratio = isWelcome ? 0 : Math.max(0.06, Math.min(1, (idx + 1) / seq.length));
  const stepText = ob.step === "summary"
    ? (ob.mode === "couple" ? "Together Passport" : "Profile Summary")
    : `Step ${idx + 1} of ${seq.length}`;
  const slotPrefix = ob.mode === "couple" && ob.slot === "b"
    ? `Together \u00B7 ${RELATIONSHIP_CONTEXTS[ob.relationshipContext].label}`
    : "";
  const badgeText = slotPrefix ? `${slotPrefix} \u00B7 ${stepText}` : stepText;
  const canExitToAlmanac = Boolean(state.profileA);
  return { isWelcome, ratio, badgeText, canExitToAlmanac };
}

function renderStudioTopBarInner() {
  const { isWelcome, ratio, badgeText, canExitToAlmanac } = computeTopBarMeta();
  return `
    <div class="onboarding-topbar-inner">
      <div class="brand-lockup">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.65">
            <path d="M12 2.5 L14.1 9.9 L21.5 12 L14.1 14.1 L12 21.5 L9.9 14.1 L2.5 12 L9.9 9.9 Z" fill="currentColor" fill-opacity="0.18" />
            <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
          </svg>
        </span>
        <span class="editorial-serif" style="font-size:1.22rem;font-weight:600;">Meridian</span>
        <span id="obSlotBadge" class="tag-badge tag-accent ${isWelcome ? "hidden" : ""}">${escHtml(badgeText)}</span>
      </div>

      <div class="flex-wrap-gap">
        <button type="button" data-action="toggle-theme" class="btn-icon-circle" title="Switch Light or Dark Palette" aria-label="Switch Theme">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="4" /><line x1="12" y1="2.5" x2="12" y2="5" /><line x1="12" y1="19" x2="12" y2="21.5" /><line x1="2.5" y1="12" x2="5" y2="12" /><line x1="19" y1="12" x2="21.5" y2="12" /></svg>
        </button>
        <button id="obExitBtn" type="button" data-onboard-action="exit-to-almanac" class="btn-quiet-sm ${canExitToAlmanac ? "" : "hidden"}">
          Back to Almanac
        </button>
      </div>
    </div>

    <div id="obTopProgress" class="ob-top-progress ${isWelcome ? "hidden" : ""}" aria-hidden="true">
      <div id="obFlowProgressFill" class="ob-top-progress-fill" style="transform:scaleX(${ratio.toFixed(4)});"></div>
    </div>
  `;
}

function updateStudioTopBarInPlace() {
  const { isWelcome, ratio, badgeText, canExitToAlmanac } = computeTopBarMeta();
  const badgeEl = document.getElementById("obSlotBadge");
  if (badgeEl) {
    badgeEl.textContent = badgeText;
    badgeEl.classList.toggle("hidden", isWelcome);
  }
  const exitBtn = document.getElementById("obExitBtn");
  if (exitBtn) {
    exitBtn.classList.toggle("hidden", !canExitToAlmanac);
  }
  const bar = document.getElementById("obTopProgress");
  if (bar) bar.classList.toggle("hidden", isWelcome);
  const fill = document.getElementById("obFlowProgressFill");
  if (fill) fill.style.transform = `scaleX(${ratio.toFixed(4)})`;
}

// ============================================================================
// Focused Single-Question Step Renderers
// ============================================================================

function renderWelcomeStep() {
  return `
    <div class="splash-stage">
      <div class="splash-emblem" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2.5 L14.1 9.9 L21.5 12 L14.1 14.1 L12 21.5 L9.9 14.1 L2.5 12 L9.9 9.9 Z" fill="currentColor" fill-opacity="0.2" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
        </svg>
      </div>

      <div class="stack-sm">
        <div class="kicker-upper" style="color:var(--accent);">Personal &amp; Relationship Almanac</div>
        <h2 class="editorial-serif splash-title">Meridian</h2>
        <p class="splash-lead">
          A quiet almanac for how you think, feel, and connect. Answer a few brief questions one at a time to build your chart and personality portrait. Everything computes locally on your device.
        </p>
      </div>

      <div class="splash-actions">
        <button type="button" data-onboard-action="start-solo" class="btn-primary" style="width:100%;min-height:48px;font-size:0.94rem;">
          Create My Profile &rarr;
        </button>
        <input id="obRestoreFileInput" type="file" accept=".json,application/json" class="hidden" />
        <button type="button" data-onboard-action="trigger-restore" class="btn-text-link" style="color:var(--ink-muted);font-size:0.82rem;">
          Already have a backup? Restore (.json)
        </button>
      </div>
    </div>
  `;
}

function renderRelContextStep() {
  const ob = state.onboarding;
  return `
    <div class="ob-question-wrap">
      <div class="ob-question-card stack-lg">
        <div class="stack-xs">
          <div class="kicker-upper" style="color:var(--accent);">Together Mode</div>
          <h2 class="editorial-serif ob-question-title">How do you two connect?</h2>
          <p class="subtitle-muted">This shapes how Meridian translates communication, priorities, and friction points.</p>
        </div>

        <div class="stack-sm">
          ${Object.values(RELATIONSHIP_CONTEXTS).map(rc => {
            const active = ob.relationshipContext === rc.id;
            return `
              <button type="button" data-onboard-action="pick-rel-context-step" data-ctx="${rc.id}"
                class="scenario-option-btn ${active ? "active" : ""}">
                <div class="stack-xs" style="width:100%;">
                  <div class="flex-between">
                    <strong style="font-size:0.98rem;">${escHtml(rc.label)}</strong>
                    ${active ? `<span class="tag-badge tag-accent">Selected</span>` : ""}
                  </div>
                  <span style="font-size:0.84rem;color:var(--ink-muted);line-height:1.48;">${escHtml(rc.focusHint)}</span>
                </div>
              </button>
            `;
          }).join("")}
        </div>

        <div class="divider-top flex-between">
          <button type="button" data-onboard-action="step-back" class="btn-quiet-sm">&larr; Back</button>
          <span></span>
        </div>
      </div>
    </div>
  `;
}

function renderNameStep() {
  const ob = state.onboarding;
  const d = getObDraft();
  const isB = ob.mode === "couple" && ob.slot === "b";
  const question = isB ? "Who are you comparing with?" : "What should we call you?";
  const subtitle = isB
    ? "Enter their first name or nickname so readings stay personal."
    : "Kept strictly local in your browser.";

  return `
    <div class="ob-question-wrap">
      <div class="ob-question-card stack-lg">
        <div class="stack-xs">
          <div class="kicker-upper" style="color:var(--accent);">${isB ? "Person 2" : "Your Profile"}</div>
          <h2 class="editorial-serif ob-question-title">${escHtml(question)}</h2>
          <p class="subtitle-muted">${escHtml(subtitle)}</p>
        </div>

        <div>
          <label class="field-label hidden" for="obInpLabel">${escHtml(question)}</label>
          <input id="obInpLabel" type="text" maxlength="32" autocomplete="given-name"
            placeholder="${isB ? "e.g. Sam..." : "First name or nickname..."}"
            value="${escAttr(d.label)}" class="input-box input-box-lg" />
        </div>

        <div class="divider-top flex-between">
          <button type="button" data-onboard-action="step-back" class="btn-quiet-sm">&larr; Back</button>
          <button type="button" data-onboard-action="next-from-name" class="btn-primary">
            Continue &rarr;
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderBirthDateStep() {
  const ob = state.onboarding;
  const d = getObDraft();
  const isB = ob.mode === "couple" && ob.slot === "b";
  const name = resolveDisplayLabel(d, ob.mode, ob.slot);
  const question = isB ? `When was ${name} born?` : "When were you born?";

  return `
    <div class="ob-question-wrap">
      <div class="ob-question-card stack-lg">
        <div class="stack-xs">
          <div class="kicker-upper" style="color:var(--accent);">Birth Sky \u00B7 Optional</div>
          <h2 class="editorial-serif ob-question-title">${escHtml(question)}</h2>
          <p class="subtitle-muted">Astronomical positions calculate locally inside your browser and never leave your device.</p>
        </div>

        <div>
          <label class="field-label hidden" for="obInpDate">Birth Date</label>
          <input id="obInpDate" type="date" min="1920-01-01" max="2035-12-31" value="${escAttr(d.dateStr)}" class="input-box input-box-lg" />
        </div>

        <div id="obErrorBanner" class="error-banner ${ob.error ? "" : "hidden"}" role="alert">${escHtml(ob.error)}</div>

        <div class="divider-top flex-between">
          <div class="flex-wrap-gap">
            <button type="button" data-onboard-action="step-back" class="btn-quiet-sm">&larr; Back</button>
            <button type="button" data-onboard-action="skip-birth" class="btn-text-link" style="color:var(--ink-muted);font-size:0.8rem;">
              Skip Birth Sky
            </button>
          </div>
          <button type="button" data-onboard-action="next-from-birth-date" class="btn-primary">
            Continue &rarr;
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderBirthTimeStep() {
  const ob = state.onboarding;
  const d = getObDraft();
  const isB = ob.mode === "couple" && ob.slot === "b";
  const name = resolveDisplayLabel(d, ob.mode, ob.slot);
  const question = isB ? `What time was ${name} born?` : "What time were you born?";

  return `
    <div class="ob-question-wrap">
      <div class="ob-question-card stack-lg">
        <div class="stack-xs">
          <div class="kicker-upper" style="color:var(--accent);">Birth Time</div>
          <h2 class="editorial-serif ob-question-title">${escHtml(question)}</h2>
          <p class="subtitle-muted">Used for your Rising sign and house angles. If unsure, you can skip exact time cleanly.</p>
        </div>

        <div class="stack-sm">
          <label class="field-label hidden" for="obInpTime">Birth Time</label>
          <input id="obInpTime" type="time" value="${escAttr(d.timeStr)}" class="input-box input-box-lg" />

          <button type="button" data-onboard-action="birth-time-unknown" class="btn-quiet" style="width:100%;">
            I don't know the exact time
          </button>
          <p class="subtitle-muted" style="font-size:0.78rem;margin:0;">
            ${d.timeUnknown
              ? "Exact birth time is needed for Placidus houses. Unknown time uses Solar Whole-Sign or Magi Geometry."
              : "Exact birth time is needed for Placidus houses; skipping uses Solar Whole-Sign or Magi Geometry."}
          </p>
        </div>

        <div id="obErrorBanner" class="error-banner ${ob.error ? "" : "hidden"}" role="alert">${escHtml(ob.error)}</div>

        <div class="divider-top flex-between">
          <button type="button" data-onboard-action="step-back" class="btn-quiet-sm">&larr; Back</button>
          <button type="button" data-onboard-action="next-from-birth-time" class="btn-primary">
            Continue &rarr;
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderBirthCityStep() {
  const ob = state.onboarding;
  const d = getObDraft();
  const isB = ob.mode === "couple" && ob.slot === "b";
  const name = resolveDisplayLabel(d, ob.mode, ob.slot);
  const question = isB ? `Where was ${name} born?` : "Where were you born?";
  const selectedTzOpt = findManualTimezoneOption(d.manualTzCode, d.manualOffsetMinutes);

  return `
    <div class="ob-question-wrap">
      <div class="ob-question-card stack-md">
        <div class="stack-xs">
          <div class="kicker-upper" style="color:var(--accent);">Birth Location</div>
          <h2 class="editorial-serif ob-question-title">${escHtml(question)}</h2>
          <p class="subtitle-muted">Sets historical timezone, Daylight Saving Time, and horizon coordinates automatically.</p>
        </div>

        <div>
          <label class="field-label hidden" for="obInpCity">Birth City</label>
          <div class="city-dropdown">
            <input id="obInpCity" type="text" autocomplete="off" placeholder="City or town (e.g. Chicago, IL)..."
              value="${escAttr(d.cityLabel)}" class="input-box input-box-lg" />
            <div id="obCityResultsBox" class="city-results hidden"></div>
          </div>
          <div id="obCityStatusLine" class="city-status-pending"></div>
          <div id="obTzConfirmLine" class="tz-confirm-line hidden"></div>
          <div id="obUtcWarningNote" class="tz-historical-note hidden"></div>
        </div>

        <div id="obLivePreview"></div>

        <div id="obTzCoordDrawer" class="grid-drawer grid-drawer-surface ${_obShowAdvancedGeo ? "is-open" : ""}">
          <button type="button" data-onboard-action="toggle-ob-geo" class="grid-drawer-trigger" aria-expanded="${_obShowAdvancedGeo ? "true" : "false"}">
            <span class="grid-drawer-title" style="font-size:0.84rem;">Adjust timezone or enter coordinates manually</span>
            <span class="drawer-chevron" aria-hidden="true">
              <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="4 6 8 10 12 6" /></svg>
            </span>
          </button>
          <div class="grid-drawer-body">
            <div class="grid-drawer-inner">
              <div class="grid-drawer-content stack-md">
                <div>
                  <div class="flex-between" style="margin-bottom:6px;">
                    <label class="field-label" for="obInpManualUtc" style="margin:0;">Birth Timezone &amp; Daylight Saving</label>
                    <button id="obTzResetAutoBtn" type="button" data-onboard-action="reset-auto-tz" class="tz-adjust-link hidden">
                      Use city &amp; date automatically
                    </button>
                  </div>
                  <select id="obInpManualUtc" class="select-box" style="font-size:0.86rem;">
                    <option value="" ${d.manualOffsetMinutes === null ? "selected" : ""}>Use city &amp; date automatically</option>
                    ${MANUAL_TIMEZONE_GROUPS.map(grp => `
                      <optgroup label="${escAttr(grp.group)}">
                        ${grp.options.map(o => `<option value="${escAttr(o.code)}" ${d.manualOffsetMinutes !== null && selectedTzOpt?.code === o.code ? "selected" : ""}>${escHtml(o.label)}</option>`).join("")}
                      </optgroup>
                    `).join("")}
                  </select>
                </div>

                <div class="form-grid-2">
                  <div>
                    <label class="field-label" for="obInpLat">Latitude</label>
                    <input id="obInpLat" type="number" step="0.0001" min="-89" max="89" placeholder="41.8781"
                      value="${d.lat !== null && d.lat !== undefined ? escAttr(d.lat) : ""}" class="input-box" />
                  </div>
                  <div>
                    <label class="field-label" for="obInpLon">Longitude</label>
                    <input id="obInpLon" type="number" step="0.0001" min="-180" max="180" placeholder="-87.6298"
                      value="${d.lon !== null && d.lon !== undefined ? escAttr(d.lon) : ""}" class="input-box" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div id="obErrorBanner" class="error-banner ${ob.error ? "" : "hidden"}" role="alert">${escHtml(ob.error)}</div>

        <div class="divider-top flex-between">
          <button type="button" data-onboard-action="step-back" class="btn-quiet-sm">&larr; Back</button>
          <button type="button" data-onboard-action="next-from-birth-city" class="btn-primary">
            Continue &rarr;
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderLensStep() {
  const d = getObDraft();
  const options = d.timeUnknown
    ? [
        { id: "placidus", title: "Solar Whole-Sign (Standard)", tag: "Recommended", desc: "Uses equal 30-degree signs starting from your Sun sign when birth time is open." },
        { id: "magi", title: "Magi Geometry (3D & Helio)", tag: "No Birth Time Needed", desc: "Removes houses altogether to map exact 3-degree angles, Sun-centered coordinates, and Chiron links." }
      ]
    : [
        { id: "placidus", title: "Placidus Houses", tag: "Most Popular", desc: "Traditional time-and-latitude wheel framing how each planet shows up in twelve real-world life areas." },
        { id: "whole-sign", title: "Whole-Sign Houses", tag: "Clean & Classic", desc: "Matches each house cleanly one-for-one with a single zodiac sign for straightforward reading." },
        { id: "magi", title: "Magi Geometry (3D & Helio)", tag: "House-Free & Multi-D", desc: "Drops house divisions in favor of tight 3-degree angles, equatorial sky height, Sun-centered Earth, and Chiron." }
      ];

  return `
    <div class="ob-question-wrap">
      <div class="ob-question-card stack-md">
        <div class="stack-xs">
          <div class="kicker-upper" style="color:var(--accent);">Sky Lens</div>
          <h2 class="editorial-serif ob-question-title">How should Meridian frame this sky?</h2>
          <p class="subtitle-muted">You can switch lenses anytime with one tap right above your chart.</p>
          ${d.timeUnknown
            ? `<p class="subtitle-muted" style="font-size:0.82rem;color:var(--accent);">Exact birth time is needed for Placidus houses, so Solar Whole-Sign and Magi Geometry are shown below.</p>`
            : ""}
        </div>

        <div class="stack-sm">
          ${options.map(opt => {
            const active = (d.houseSystem || "placidus") === opt.id || (d.timeUnknown && opt.id === "placidus" && d.houseSystem !== "magi");
            return `
              <button type="button" data-onboard-action="pick-lens" data-sys="${opt.id}"
                class="scenario-option-btn ${active ? "active" : ""}">
                <div class="stack-xs" style="width:100%;">
                  <div class="flex-between">
                    <strong style="font-size:0.96rem;">${escHtml(opt.title)}</strong>
                    <span class="tag-badge ${active ? "tag-accent" : ""}">${escHtml(opt.tag)}</span>
                  </div>
                  <span style="font-size:0.84rem;color:var(--ink-muted);line-height:1.5;">${escHtml(opt.desc)}</span>
                </div>
              </button>
            `;
          }).join("")}
        </div>

        <div class="divider-top flex-between">
          <button type="button" data-onboard-action="step-back" class="btn-quiet-sm">&larr; Back</button>
          <button type="button" data-onboard-action="skip-lens-next" class="btn-primary">Continue &rarr;</button>
        </div>
      </div>
    </div>
  `;
}

function getMetaForAssessmentStep(kind) {
  const ob = state.onboarding;
  const d = getObDraft();
  const isB = ob.mode === "couple" && ob.slot === "b";
  const name = resolveDisplayLabel(d, ob.mode, ob.slot);

  const map = {
    mbti: {
      kicker: "Thinking Style",
      title: isB ? `${name}'s Thinking Style` : "How Your Mind Works",
      explainer: SYSTEM_EXPLAINERS.mbti,
      quizLabel: `${ASSESSMENT_COUNTS.mbti.labelRange} Everyday Scenarios (~60 sec)`,
      manualLabel: "Pick From All 16 Types",
      currentVal: d.mbti ? `${d.mbti} (${MBTI_TYPES[d.mbti]?.title || ""})` : ""
    },
    enneagram: {
      kicker: "Core Drive",
      title: isB ? `${name}'s Core Drive` : "What Drives You Under Pressure",
      explainer: SYSTEM_EXPLAINERS.enneagram,
      quizLabel: `${ASSESSMENT_COUNTS.enneagram.labelRange} Scenarios (~60 sec)`,
      manualLabel: "Pick From Types 1 to 9 + Wing",
      currentVal: d.ennCore ? (d.ennWing || `Type ${d.ennCore}`) : ""
    },
    instinct: {
      kicker: "Instinctual Drives",
      title: isB ? `${name}'s Instinctual Drives` : "Where Attention Goes First",
      explainer: SYSTEM_EXPLAINERS.instincts,
      quizLabel: `${ASSESSMENT_COUNTS.instinct.labelRange} Most / Least Scenes (~60 sec)`,
      manualLabel: "Pick Your 2-Drive Stack",
      currentVal: d.instinct ? `${INSTINCT_STACKS[d.instinct]?.label || d.instinct}` : ""
    }
  };
  return map[kind] || { kicker: "", title: "", explainer: SYSTEM_EXPLAINERS.mbti, quizLabel: "", manualLabel: "", currentVal: "" };
}

function renderAssessmentOrPickerStep(kind) {
  const ob = state.onboarding;
  const d = getObDraft();
  const prov = getObProv();
  const m = getMetaForAssessmentStep(kind);
  const isPersonB = ob.mode === "couple" && ob.slot === "b";

  if (isPersonB) {
    return renderManualPickerView(kind, m, d, prov);
  }

  if (ob.subMode === "choose") {
    return `
      <div class="onboarding-center-wrap">
        <div class="onboarding-card stack-md">
          <div class="divider-bottom">
            <div class="kicker-upper" style="color:var(--accent);">${escHtml(m.kicker)}</div>
            <h2 class="editorial-serif ob-question-title" style="margin-top:3px;">${escHtml(m.title)}</h2>
            ${m.currentVal ? `<div class="city-status-ok" style="margin-top:6px;">Currently selected: ${escHtml(m.currentVal)}</div>` : ""}
          </div>

          <div class="quiet-note">
            ${escHtml(m.explainer.summary)}
          </div>

          <div class="cards-grid-2">
            <button type="button" data-onboard-action="start-quiz" data-kind="${kind}" class="entry-choice-card text-left-btn stack-sm" style="border-color:color-mix(in srgb, var(--accent) 40%, var(--border));">
              <div class="kicker-upper" style="color:var(--accent);">Guided Assessment</div>
              <strong class="editorial-serif" style="font-size:1.2rem;">Help Me Find It</strong>
              <span style="font-size:0.84rem;color:var(--ink-muted);line-height:1.5;">${escHtml(m.quizLabel)}. Real-life situations in plain English, one scene at a time.</span>
              <span class="btn-text-link">Start Scenarios &rarr;</span>
            </button>

            <button type="button" data-onboard-action="start-manual" data-kind="${kind}" class="entry-choice-card text-left-btn stack-sm">
              <div class="kicker-upper" style="color:var(--air);">Fast Picker</div>
              <strong class="editorial-serif" style="font-size:1.2rem;">I Already Know</strong>
              <span style="font-size:0.84rem;color:var(--ink-muted);line-height:1.5;">${escHtml(m.manualLabel)} in a clean visual card grid.</span>
              <span class="btn-text-link" style="color:var(--air);">Choose Directly &rarr;</span>
            </button>
          </div>

          <div class="divider-top flex-between">
            <button type="button" data-onboard-action="step-back" class="btn-quiet-sm">&larr; Back</button>
            ${m.currentVal
              ? `<button type="button" data-onboard-action="keep-metric" data-kind="${kind}" class="btn-primary">
                  Keep Current &rarr;
                </button>`
              : `<button type="button" data-onboard-action="skip-metric" data-kind="${kind}" class="btn-text-link" style="color:var(--ink-muted);">
                  Skip for now &rarr;
                </button>`}
          </div>
        </div>
      </div>
    `;
  }

  if (ob.subMode === "quiz") {
    return renderScenarioQuizView(kind, m);
  }

  if (ob.subMode === "result" && ob.quizResult) {
    return renderAssessmentResultView(kind, m);
  }

  return renderManualPickerView(kind, m, d, prov);
}

function getEnneagramPhaseInfo(ob) {
  const coreCount = ENNEAGRAM_CORE_SCENARIOS.length;
  const baseAnswers = { ...(ob.quizAnswers || {}) };
  delete baseAnswers[ENNEAGRAM_TIEBREAKER_ID];
  const preTieRes = scoreEnneagramCore(baseAnswers);
  const answeredCoreCount = ENNEAGRAM_CORE_SCENARIOS.filter(q => Boolean(baseAnswers[q.id])).length;
  const needsTie = answeredCoreCount < coreCount ? true : needsEnneagramTiebreaker(preTieRes);
  const wingCursor = needsTie ? coreCount + 1 : coreCount;
  const totalSteps = wingCursor + 1;
  return { coreCount, preTieRes, needsTie, wingCursor, totalSteps };
}

function getQuizQuestionState(kind, m) {
  const ob = state.onboarding;
  let qObj = null;
  let totalSteps = 0;
  let curNum = 1;
  let isWingPhase = false;
  let badgeText = "";
  let progressRatio = 0.1;

  if (kind === "mbti") {
    const activeQs = getActiveMbtiScenarios(ob.quizAnswers);
    const baseCount = ASSESSMENT_COUNTS.mbti.base;
    totalSteps = activeQs.length;
    curNum = ob.quizCursor + 1;
    qObj = activeQs[ob.quizCursor];
    if (ob.quizCursor < baseCount) {
      badgeText = `Question ${curNum} of ${baseCount}`;
      progressRatio = 0.08 + (curNum / baseCount) * 0.76;
    } else {
      const tbIdx = ob.quizCursor - baseCount + 1;
      const tbTotal = Math.max(1, activeQs.length - baseCount);
      badgeText = `Tiebreaker ${tbIdx} of ${tbTotal}`;
      progressRatio = 0.84 + (tbIdx / tbTotal) * 0.16;
    }
  } else if (kind === "instinct") {
    totalSteps = INSTINCT_SCENARIOS.length;
    curNum = ob.quizCursor + 1;
    qObj = INSTINCT_SCENARIOS[ob.quizCursor];
    badgeText = `Question ${curNum} of ${totalSteps}`;
    progressRatio = curNum / Math.max(1, totalSteps);
  } else if (kind === "enneagram") {
    const info = getEnneagramPhaseInfo(ob);
    totalSteps = info.totalSteps;
    if (ob.quizCursor < info.coreCount) {
      curNum = ob.quizCursor + 1;
      qObj = ENNEAGRAM_CORE_SCENARIOS[ob.quizCursor];
      badgeText = `Question ${curNum} of ${info.coreCount}`;
      progressRatio = 0.10 + (curNum / info.coreCount) * 0.66;
    } else if (info.needsTie && ob.quizCursor === info.coreCount) {
      curNum = info.coreCount + 1;
      if (!ob.tiebreakerQuestion) {
        ob.tiebreakerQuestion = buildEnneagramTiebreakerQuestion(info.preTieRes.rankedCores);
      }
      qObj = ob.tiebreakerQuestion;
      badgeText = "Tiebreaker";
      progressRatio = 0.88;
    } else {
      isWingPhase = true;
      const wingQs = ENNEAGRAM_WING_SCENARIOS[ob.wingCore || info.preTieRes.topCore.num || 5] || [];
      curNum = totalSteps;
      qObj = wingQs[0];
      badgeText = "Final Style Check";
      progressRatio = 1.0;
    }
  }
  progressRatio = Math.max(0.05, Math.min(1, progressRatio));
  return { qObj, totalSteps, curNum, isWingPhase, badgeText, progressRatio, m };
}

function renderQuizQuestionSlotHtml(kind, qState) {
  const ob = state.onboarding;
  const { qObj, isWingPhase } = qState;
  if (!qObj) return "";
  const existingAns = isWingPhase ? ob.wingAnswers[qObj.id] : ob.quizAnswers[qObj.id];
  const isRank2 = qObj.mode === "rank2";
  const rankObj = isRank2 && existingAns && typeof existingAns === "object"
    ? existingAns
    : { most: "", least: "" };
  const rankHint = isRank2
    ? (rankObj.most && rankObj.least
        ? "Tap Most or Least to clear a pick, or tap the third option to pick it as Most."
        : rankObj.most
          ? "Step 2 of 2: Now tap what sounds LEAST like you (or tap your first pick to undo)."
          : "Step 1 of 2: Tap what sounds MOST like you first, then what sounds LEAST like you.")
    : (qObj.whyHint || "");

  return `
    <div class="stack-md">
      <div class="stack-xs">
        <h3 class="editorial-serif" style="margin:0;font-size:1.38rem;line-height:1.3;">${escHtml(qObj.prompt)}</h3>
        ${rankHint ? `<p class="subtitle-muted" style="font-size:0.82rem;${isRank2 && rankObj.most && !rankObj.least ? "color:var(--accent);font-weight:600;" : ""}">${escHtml(rankHint)}</p>` : ""}
      </div>

      <div class="stack-sm">
        ${qObj.options.map((opt, idx) => {
          const valKey = isWingPhase ? opt.wing : opt.id;
          const isMost = isRank2 && rankObj.most === valKey;
          const isLeast = isRank2 && rankObj.least === valKey;
          const active = isRank2 ? (isMost || isLeast) : (existingAns === valKey);
          const badgeHtml = isMost
            ? `<span class="tag-badge tag-accent" style="margin-left:auto;flex-shrink:0;">Most</span>`
            : isLeast
              ? `<span class="tag-badge" style="margin-left:auto;flex-shrink:0;">Least</span>`
              : "";
          return `
            <button type="button" data-onboard-action="answer-quiz" data-kind="${kind}" data-wing="${isWingPhase ? "1" : "0"}"
              data-qid="${escAttr(qObj.id)}" data-val="${escAttr(valKey)}"
              class="scenario-option-btn ${active ? "active" : ""}">
              <span class="scenario-letter">${String.fromCharCode(65 + idx)}</span>
              <span style="font-size:0.92rem;line-height:1.48;color:var(--ink);">${escHtml(opt.text)}</span>
              ${badgeHtml}
            </button>
          `;
        }).join("")}
      </div>
      ${isRank2 && rankObj.most && rankObj.least
        ? `<div class="flex-between" style="justify-content:flex-end;">
            <button type="button" data-onboard-action="instinct-next" class="btn-primary">
              ${ob.quizCursor + 1 < INSTINCT_SCENARIOS.length ? "Keep &amp; Next &rarr;" : "Keep &amp; See Result &rarr;"}
            </button>
          </div>`
        : ""}
    </div>
  `;
}

function renderScenarioQuizView(kind, m) {
  const ob = state.onboarding;
  const qState = getQuizQuestionState(kind, m);
  const { qObj, isWingPhase, badgeText, progressRatio } = qState;
  if (!qObj) return "";

  return `
    <div class="ob-question-wrap">
      <div class="ob-question-card stack-md">
        <div class="flex-between">
          <span id="obQuizPhaseTitle" class="kicker-upper" style="color:var(--accent);">
            ${escHtml(m.title)} \u00B7 ${isWingPhase ? "Fine-Tuning Your Style" : escHtml(qObj.chapter || "Scenario")}
          </span>
          <span id="obQuizCountBadge" class="tag-badge">${escHtml(badgeText)}</span>
        </div>

        <div class="ob-progress-track" aria-hidden="true">
          <div id="obQuizProgressFill" class="ob-progress-fill" style="transform:scaleX(${progressRatio.toFixed(4)});"></div>
        </div>

        <div id="obQuizQuestionSlot">${renderQuizQuestionSlotHtml(kind, qState)}</div>

        <div class="divider-top flex-between">
          <button type="button" data-onboard-action="quiz-back" data-kind="${kind}" class="btn-quiet-sm">&larr; Previous</button>
          <div class="flex-wrap-gap">
            <button type="button" data-onboard-action="start-manual" data-kind="${kind}" class="btn-text-link" style="font-size:0.78rem;color:var(--ink-muted);">
              Switch to Fast Picker
            </button>
            <button type="button" data-onboard-action="skip-metric" data-kind="${kind}" class="btn-text-link" style="font-size:0.78rem;color:var(--ink-muted);">
              Skip
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderAssessmentResultView(kind) {
  const ob = state.onboarding;
  const res = ob.quizResult;

  if (kind === "mbti") {
    const top = res.topMatch;
    const alt = res.hasCloseRunnerUp ? res.runnerUp : null;
    const axisBreakdown = Array.isArray(res.axisBreakdown) ? res.axisBreakdown : [];
    const narrowest = Array.isArray(res.narrowAxes) && res.narrowAxes.length ? res.narrowAxes[0] : null;
    const cards = alt
      ? [
          { t: top, badge: "Closest Match", primary: true },
          { t: alt, badge: "Close Runner-Up", primary: false }
        ]
      : [{ t: top, badge: "Clear Match", primary: true }];
    const subtitleText = alt && narrowest
      ? `Closest call: ${narrowest.pairLabel}. Compare both options side by side and choose whichever fits best.`
      : "Every pair leaned clearly in one direction across your answers. Confirm below or browse all 16 types.";

    return `
      <div class="onboarding-center-wrap">
        <div class="onboarding-card stack-md">
          <div class="divider-bottom">
            <div class="kicker-upper" style="color:var(--earth);">Assessment Result \u00B7 Confirm Fit</div>
            <h2 class="editorial-serif" style="margin:2px 0 0;font-size:1.5rem;">${alt ? "Closest Thinking Style Match" : "Clear Thinking Style Match"}</h2>
            <p class="subtitle-muted">${escHtml(subtitleText)}</p>
          </div>

          ${axisBreakdown.length
            ? `<div class="preview-banner stack-xs">
                <div class="kicker-upper">How Each Pair Leaned</div>
                <div class="flex-wrap-gap">
                  ${axisBreakdown.map(ax => `
                    <span class="tag-badge ${ax.isClose ? "" : "tag-accent"}">
                      ${escHtml(ax.winnerLabel)} (${ax.isClose ? "Close 2-1" : "Clear"})
                    </span>
                  `).join("")}
                </div>
              </div>`
            : ""}

          <div class="${alt ? "cards-grid-2" : "stack-sm"}">
            ${cards.map(c => {
              const [l0, l1, l2, l3] = c.t.code.split("");
              const plainAxes = [
                l0 === "E" ? "Outward" : "Inward",
                l1 === "S" ? "Concrete Details" : "Big-Picture Patterns",
                l2 === "T" ? "Logic First" : "People First",
                l3 === "J" ? "Settled Plans" : "Open Plans"
              ].join(" \u00B7 ");
              return `
                <div class="entry-choice-card stack-sm" style="${c.primary ? "border-color:var(--accent);" : ""}">
                  <div class="flex-between">
                    <strong class="editorial-serif" style="font-size:1.22rem;color:var(--accent);">${escHtml(c.t.title)}</strong>
                    <span class="tag-badge ${c.primary ? "tag-accent" : ""}">${escHtml(c.badge)}</span>
                  </div>
                  <div class="meta-line" style="font-size:0.78rem;">${escHtml(c.t.code)} \u00B7 ${escHtml(plainAxes)}</div>
                  <p style="margin:0;font-size:0.86rem;line-height:1.55;color:var(--ink-muted);">${escHtml(c.t.everydayCheck)}</p>
                  <button type="button" data-onboard-action="confirm-quiz" data-kind="mbti" data-val="${escAttr(c.t.code)}"
                    class="${c.primary ? "btn-primary" : "btn-quiet"}" style="margin-top:auto;">
                    Use ${escHtml(c.t.title)} (${escHtml(c.t.code)}) &rarr;
                  </button>
                </div>
              `;
            }).join("")}
          </div>

          <div class="divider-top flex-between">
            <div class="flex-wrap-gap">
              <button type="button" data-onboard-action="result-back" data-kind="mbti" class="btn-quiet-sm">&larr; Last Question</button>
              <button type="button" data-onboard-action="start-quiz" data-kind="mbti" class="btn-text-link" style="font-size:0.8rem;color:var(--ink-muted);">Retake All</button>
            </div>
            <button type="button" data-onboard-action="start-manual" data-kind="mbti" class="btn-text-link">View All 16 Types</button>
          </div>
        </div>
      </div>
    `;
  }

  if (kind === "enneagram") {
    const top = res.topCore;
    const alt = res.runnerUpCore;
    const selectedCoreNum = ob.wingCore || top.num;
    const activeCoreObj = ENNEAGRAM_CORES[selectedCoreNum];
    const wings = activeCoreObj ? activeCoreObj.wings : [];

    return `
      <div class="onboarding-center-wrap">
        <div class="onboarding-card stack-md">
          <div class="divider-bottom">
            <div class="kicker-upper" style="color:var(--earth);">Core Drive Result \u00B7 Confirm Fit</div>
            <h2 class="editorial-serif" style="margin:2px 0 0;font-size:1.5rem;">Confirm Core Motivation &amp; Style</h2>
            <p class="subtitle-muted">Pick the description that fits best, then keep or change the optional style flavor below.</p>
          </div>

          <div class="cards-grid-2">
            ${[
              { c: top, label: "Closest Match" },
              { c: alt, label: "Close Runner-Up" }
            ].map(item => {
              const sel = selectedCoreNum === item.c.num;
              return `
                <button type="button" data-onboard-action="pick-result-core" data-core="${item.c.num}"
                  class="entry-choice-card text-left-btn stack-xs" style="${sel ? "border-color:var(--accent);background:var(--accent-soft);" : ""}">
                  <div class="flex-between" style="width:100%;">
                    <strong class="editorial-serif" style="font-size:1.14rem;color:var(--accent);">${escHtml(item.c.name)}</strong>
                    <span class="tag-badge ${sel ? "tag-accent" : ""}">${escHtml(item.label)}</span>
                  </div>
                  <p style="margin:0;font-size:0.84rem;line-height:1.5;color:var(--ink-muted);">${escHtml(item.c.coreDrive)}</p>
                </button>
              `;
            }).join("")}
          </div>

          ${wings.length
            ? `<div class="preview-banner stack-xs">
                <div class="kicker-upper">Optional Style Flavor for Type ${selectedCoreNum}</div>
                <div class="stack-xs">
                  ${wings.map(w => `
                    <button type="button" data-onboard-action="set-result-wing" data-wing="${escAttr(w)}"
                      class="seg-clean-btn ${res.selectedWing === w ? "active" : ""}" style="border:1px solid var(--border-strong);text-align:left;padding:8px 12px;width:100%;">
                      <strong>${escHtml(w)}</strong> \u00B7 ${escHtml(WING_HINTS[w])}
                    </button>
                  `).join("")}
                  <button type="button" data-onboard-action="set-result-wing" data-wing=""
                    class="seg-clean-btn ${!res.selectedWing ? "active" : ""}" style="border:1px solid var(--border-strong);text-align:left;padding:8px 12px;width:100%;">
                    Balanced / Skip Optional Flavor
                  </button>
                </div>
              </div>`
            : ""}

          <div class="divider-top flex-between">
            <div class="flex-wrap-gap">
              <button type="button" data-onboard-action="result-back" data-kind="enneagram" class="btn-quiet-sm">&larr; Last Question</button>
              <button type="button" data-onboard-action="start-quiz" data-kind="enneagram" class="btn-text-link" style="font-size:0.8rem;color:var(--ink-muted);">Retake All</button>
              <button type="button" data-onboard-action="start-manual" data-kind="enneagram" class="btn-text-link">All 9 Types</button>
            </div>
            <button type="button" data-onboard-action="confirm-quiz" data-kind="enneagram" data-val="${selectedCoreNum}" class="btn-primary">
              Use ${escHtml(res.selectedWing || `Type ${selectedCoreNum}`)} &rarr;
            </button>
          </div>
        </div>
      </div>
    `;
  }

  const topSt = res.topStack;
  const altSt = res.hasCloseRunnerUp ? res.runnerUpStack : null;
  const blindMeta = INSTINCT_DRIVE_META[res.blindSpot];
  const instCards = altSt
    ? [
        { st: topSt, badge: "Closest Match", primary: true },
        { st: altSt, badge: "Close Runner-Up", primary: false }
      ]
    : [{ st: topSt, badge: "Clear Match", primary: true }];
  return `
    <div class="onboarding-center-wrap">
      <div class="onboarding-card stack-md">
        <div class="divider-bottom">
          <div class="kicker-upper" style="color:var(--earth);">Everyday Priorities Result</div>
          <h2 class="editorial-serif" style="margin:2px 0 0;font-size:1.5rem;">Where Your Attention Goes First</h2>
          <p class="subtitle-muted">Likely blind spot: ${escHtml(blindMeta.shortName)}. ${escHtml(blindMeta.blindTell)}</p>
        </div>

        <div class="${altSt ? "cards-grid-2" : "stack-sm"}">
          ${instCards.map(item => {
            const plainTitle = item.st.label.split("\u00B7")[1]?.trim() || item.st.label;
            return `
              <div class="entry-choice-card stack-sm" style="${item.primary ? "border-color:var(--accent);" : ""}">
                <div class="flex-between">
                  <strong class="editorial-serif" style="font-size:1.18rem;color:var(--accent);">${escHtml(plainTitle)}</strong>
                  <span class="tag-badge ${item.primary ? "tag-accent" : ""}">${escHtml(item.badge)}</span>
                </div>
                <div class="meta-line" style="font-size:0.76rem;">Shorthand: ${escHtml(item.st.code)}</div>
                <p style="margin:0;font-size:0.84rem;line-height:1.5;color:var(--ink-muted);">${escHtml(item.st.sub)}</p>
                <button type="button" data-onboard-action="confirm-quiz" data-kind="instinct" data-val="${escAttr(item.st.code)}"
                  class="${item.primary ? "btn-primary" : "btn-quiet"}" style="margin-top:auto;">
                  Use ${escHtml(plainTitle)} &rarr;
                </button>
              </div>
            `;
          }).join("")}
        </div>

        <div class="divider-top flex-between">
          <div class="flex-wrap-gap">
            <button type="button" data-onboard-action="result-back" data-kind="instinct" class="btn-quiet-sm">&larr; Last Question</button>
            <button type="button" data-onboard-action="start-quiz" data-kind="instinct" class="btn-text-link" style="font-size:0.8rem;color:var(--ink-muted);">Retake All</button>
          </div>
          <button type="button" data-onboard-action="start-manual" data-kind="instinct" class="btn-text-link">View All 6 Stacks</button>
        </div>
      </div>
    </div>
  `;
}

function renderManualPickerView(kind, m, d) {
  const ob = state.onboarding;
  const isPersonB = ob.mode === "couple" && ob.slot === "b";
  const canSavePersonB = isPersonB && hasAtLeastOneActiveMetric(d);
  const saveNowBtnHtml = canSavePersonB
    ? `<button type="button" data-onboard-action="save-person-b-home" class="btn-quiet-sm">Save &amp; Return Home</button>`
    : "";
  const canReturnToQuiz = !isPersonB && (ob.manualReturnSubMode === "quiz" || ob.manualReturnSubMode === "result");
  const returnQuizLabel = ob.manualReturnSubMode === "result" ? "Return to Result" : "Return to Quiz";
  const backAction = isPersonB ? "step-back" : (canReturnToQuiz ? "back-from-manual" : "back-to-choose");
  const backLabel = canReturnToQuiz ? `&larr; ${returnQuizLabel}` : "&larr; Back";

  if (kind === "mbti") {
    return `
      <div class="onboarding-center-wrap">
        <div class="onboarding-card onboarding-card-wide stack-md">
          <div class="flex-between divider-bottom">
            <div>
              <div class="kicker-upper" style="color:var(--air);">${isPersonB ? "Together Setup \u00B7 Myers-Briggs" : "Fast Picker \u00B7 Myers-Briggs"}</div>
              <h2 class="editorial-serif" style="margin:2px 0 0;font-size:1.45rem;">${isPersonB ? escHtml(m.title) : "Choose Thinking Style"}</h2>
              ${isPersonB ? `<p class="subtitle-muted" style="font-size:0.82rem;margin-top:3px;">Pick what they shared with you, or skip for now.</p>` : ""}
            </div>
            ${isPersonB
              ? saveNowBtnHtml
              : (canReturnToQuiz
                  ? `<button type="button" data-onboard-action="back-from-manual" class="btn-quiet-sm">&larr; ${returnQuizLabel}</button>`
                  : `<button type="button" data-onboard-action="start-quiz" data-kind="mbti" class="btn-quiet-sm">Take ${ASSESSMENT_COUNTS.mbti.shortRange} Instead</button>`)}
          </div>

          <div class="type-grid-4">
            ${Object.values(MBTI_TYPES).map(t => {
              const sel = d.mbti === t.code;
              return `
                <button type="button" data-onboard-action="pick-manual-mbti" data-code="${t.code}"
                  class="picker-tile ${sel ? "active" : ""}">
                  <div class="flex-between" style="width:100%;">
                    <strong class="editorial-serif" style="font-size:1.08rem;color:var(--accent);">${t.code}</strong>
                    <span class="meta-line" style="font-size:0.7rem;">${escHtml(t.stack.slice(0, 2).join("/"))}</span>
                  </div>
                  <div style="font-size:0.8rem;font-weight:600;">${escHtml(t.title)}</div>
                  <div style="font-size:0.74rem;color:var(--ink-muted);line-height:1.4;">${escHtml(t.everydayCheck)}</div>
                </button>
              `;
            }).join("")}
          </div>

          <div class="divider-top flex-between">
            <button type="button" data-onboard-action="${backAction}" data-kind="mbti" class="btn-quiet-sm">${backLabel}</button>
            <button type="button" data-onboard-action="${d.mbti ? "keep-metric" : "skip-metric"}" data-kind="mbti" class="btn-text-link" style="color:var(--ink-muted);">${d.mbti ? "Keep Current &rarr;" : "Skip Myers-Briggs &rarr;"}</button>
          </div>
        </div>
      </div>
    `;
  }

  if (kind === "enneagram") {
    const selCore = ob.selectedManualCore || d.ennCore || null;
    const selWing = ob.selectedManualCore ? (ob.selectedManualWing || "") : (d.ennWing || "");
    const wings = selCore && ENNEAGRAM_CORES[selCore] ? ENNEAGRAM_CORES[selCore].wings : [];
    return `
      <div class="onboarding-center-wrap">
        <div class="onboarding-card onboarding-card-wide stack-md">
          <div class="flex-between divider-bottom">
            <div>
              <div class="kicker-upper" style="color:var(--air);">${isPersonB ? "Together Setup \u00B7 Enneagram" : "Fast Picker \u00B7 Enneagram"}</div>
              <h2 class="editorial-serif" style="margin:2px 0 0;font-size:1.45rem;">${isPersonB ? `${escHtml(m.title)} (Optional)` : "Choose Core Type (1 to 9) & Optional Wing"}</h2>
              ${isPersonB ? `<p class="subtitle-muted" style="font-size:0.82rem;margin-top:3px;">Enter what they shared, or skip for now.</p>` : ""}
            </div>
            ${isPersonB
              ? saveNowBtnHtml
              : (canReturnToQuiz
                  ? `<button type="button" data-onboard-action="back-from-manual" class="btn-quiet-sm">&larr; ${returnQuizLabel}</button>`
                  : `<button type="button" data-onboard-action="start-quiz" data-kind="enneagram" class="btn-quiet-sm">Take ${ASSESSMENT_COUNTS.enneagram.shortRange} Instead</button>`)}
          </div>

          <div class="enn-grid-3">
            ${Object.values(ENNEAGRAM_CORES).map(c => {
              const sel = selCore === c.num;
              return `
                <button type="button" data-onboard-action="pick-manual-enn" data-core="${c.num}"
                  class="picker-tile ${sel ? "active" : ""}">
                  <div class="flex-between" style="width:100%;">
                    <strong class="editorial-serif" style="font-size:1.05rem;color:var(--accent);">Type ${c.num}</strong>
                    <span class="tag-badge" style="font-size:0.68rem;">${escHtml(c.center)}</span>
                  </div>
                  <div style="font-size:0.82rem;font-weight:600;">${escHtml(c.name.split("\u00B7")[1]?.trim() || c.name)}</div>
                  <div style="font-size:0.75rem;color:var(--ink-muted);line-height:1.42;">${escHtml(c.coreDrive)}</div>
                </button>
              `;
            }).join("")}
          </div>

          ${selCore
            ? `<div class="preview-banner stack-xs">
                <div class="kicker-upper">Step 2: Wing Accent for Type ${selCore} (Optional)</div>
                <div class="flex-wrap-gap">
                  ${wings.map(w => `
                    <button type="button" data-onboard-action="pick-manual-wing" data-wing="${w}"
                      class="seg-clean-btn ${selWing === w ? "active" : ""}" style="border:1px solid var(--border-strong);">
                      ${escHtml(w)} \u00B7 ${escHtml(WING_HINTS[w])}
                    </button>
                  `).join("")}
                  <button type="button" data-onboard-action="pick-manual-wing" data-wing=""
                    class="seg-clean-btn ${!selWing ? "active" : ""}" style="border:1px solid var(--border-strong);">
                    Balanced / Skip Wing
                  </button>
                </div>
              </div>`
            : ""}

          <div class="divider-top flex-between">
            <button type="button" data-onboard-action="${backAction}" data-kind="enneagram" class="btn-quiet-sm">${backLabel}</button>
            <div class="flex-wrap-gap">
              <button type="button" data-onboard-action="${d.ennCore ? "keep-metric" : "skip-metric"}" data-kind="enneagram" class="btn-text-link" style="color:var(--ink-muted);">${d.ennCore ? "Keep Current" : "Skip Enneagram"}</button>
              ${selCore
                ? `<button type="button" data-onboard-action="save-manual-enn" class="btn-primary">Continue &rarr;</button>`
                : ""}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="onboarding-center-wrap">
      <div class="onboarding-card stack-md">
        <div class="flex-between divider-bottom">
          <div>
            <div class="kicker-upper" style="color:var(--air);">${isPersonB ? "Together Setup \u00B7 Instinctual Drives" : "Fast Picker \u00B7 Instinctual Drives"}</div>
            <h2 class="editorial-serif" style="margin:2px 0 0;font-size:1.45rem;">${isPersonB ? `${escHtml(m.title)} (Optional)` : "Pick Your 2-Drive Stack"}</h2>
            ${isPersonB ? `<p class="subtitle-muted" style="font-size:0.82rem;margin-top:3px;">Pick what they shared, or skip to finish and return Home.</p>` : ""}
          </div>
          ${isPersonB
            ? saveNowBtnHtml
            : (canReturnToQuiz
                ? `<button type="button" data-onboard-action="back-from-manual" class="btn-quiet-sm">&larr; ${returnQuizLabel}</button>`
                : `<button type="button" data-onboard-action="start-quiz" data-kind="instinct" class="btn-quiet-sm">Take ${ASSESSMENT_COUNTS.instinct.shortRange} Instead</button>`)}
        </div>

        <div class="cards-grid-2">
          ${Object.values(INSTINCT_STACKS).map(st => {
            const sel = d.instinct === st.code;
            return `
              <button type="button" data-onboard-action="pick-manual-instinct" data-code="${st.code}"
                class="picker-tile ${sel ? "active" : ""}">
                <strong class="editorial-serif" style="font-size:1.05rem;color:var(--accent);">${escHtml(st.code)}</strong>
                <div style="font-size:0.84rem;font-weight:600;">${escHtml(st.label.split("\u00B7")[1]?.trim() || st.label)}</div>
                <div style="font-size:0.78rem;color:var(--ink-muted);line-height:1.45;">${escHtml(st.sub)}</div>
              </button>
            `;
          }).join("")}
        </div>

        ${ob.error ? `<div class="error-banner" role="alert">${escHtml(ob.error)}</div>` : ""}

        <div class="divider-top flex-between">
          <button type="button" data-onboard-action="${backAction}" data-kind="instinct" class="btn-quiet-sm">${backLabel}</button>
          <button type="button" data-onboard-action="${d.instinct && !isPersonB ? "keep-metric" : "skip-metric"}" data-kind="instinct" class="${isPersonB ? "btn-primary" : "btn-text-link"}" style="${isPersonB ? "" : "color:var(--ink-muted);"}">
            ${isPersonB ? "Finish &amp; Return Home &rarr;" : (d.instinct ? "Keep Current &rarr;" : "Skip Drives &rarr;")}
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderPassportPersonCard(slot, d, prov, showEditButtons = true) {
  const name = resolveDisplayLabel(d, state.onboarding.mode, slot);
  const birthOk = hasValidBirthInput(d);
  const rows = [
    {
      label: "Birth Sky",
      step: "birth_date",
      val: birthOk ? `${formatFriendlyDate(d.dateStr)}${d.timeUnknown ? " (No exact time)" : ` at ${formatFriendlyTime(d.timeStr)}`}` : "Skipped"
    },
    {
      label: "Myers-Briggs",
      step: "mbti",
      val: d.mbti ? `${d.mbti} \u00B7 ${MBTI_TYPES[d.mbti]?.title || ""}` : "Skipped"
    },
    {
      label: "Enneagram",
      step: "enneagram",
      val: d.ennCore ? `${d.ennWing || `Type ${d.ennCore}`}` : "Skipped"
    },
    {
      label: "Everyday Priorities",
      step: "instinct",
      val: d.instinct ? INSTINCT_STACKS[d.instinct]?.label : "Skipped"
    }
  ];

  return `
    <div class="entry-choice-card stack-sm">
      <div class="flex-between divider-bottom" style="padding-bottom:10px;">
        <strong class="editorial-serif" style="font-size:1.22rem;">${escHtml(name)}</strong>
        ${showEditButtons
          ? `<button type="button" data-onboard-action="edit-slot-step" data-slot="${slot}" data-step="name" class="btn-text-link" style="font-size:0.78rem;">Edit</button>`
          : ""}
      </div>
      <div class="stack-xs">
        ${rows.map(r => `
          <div class="flex-between" style="padding:6px 0;border-bottom:1px solid var(--border-subtle);font-size:0.84rem;">
            <span style="color:var(--ink-muted);">${escHtml(r.label)}</span>
            <div class="flex-wrap-gap" style="gap:6px;">
              <strong style="font-weight:600;${r.val === "Skipped" ? "color:var(--ink-muted);font-weight:500;" : ""}">${escHtml(r.val)}</strong>
              ${showEditButtons
                ? `<button type="button" data-onboard-action="edit-slot-step" data-slot="${slot}" data-step="${r.step}" class="btn-quiet-sm" style="min-height:24px;padding:2px 8px;font-size:0.7rem;">
                    ${r.val === "Skipped" ? "Add" : "Change"}
                  </button>`
                : ""}
            </div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function renderSummaryStep() {
  const ob = state.onboarding;
  const dA = ob.draftA || createEmptyInputDraft();
  const dB = ob.draftB || createEmptyInputDraft();
  const activeA = hasAtLeastOneActiveMetric(dA);
  const activeB = hasAtLeastOneActiveMetric(dB);
  const needPartnerSetup = ob.mode === "couple" && !activeB;

  return `
    <div class="onboarding-center-wrap">
      <div class="onboarding-card ${ob.mode === "couple" ? "onboarding-card-wide" : ""} stack-md">
        <div class="flex-between divider-bottom">
          <div>
            <div class="kicker-upper" style="color:var(--earth);">Ready to Unlock</div>
            <h2 class="editorial-serif" style="margin:2px 0 0;font-size:1.52rem;">
              ${ob.mode === "couple" ? "Together Mode Passport" : "Your Meridian Profile"}
            </h2>
            <p class="subtitle-muted">Saved locally in your browser. Adjust any layer anytime in Settings.</p>
          </div>
          <button type="button" data-onboard-action="download-backup" class="btn-quiet-sm">Download Backup (.json)</button>
        </div>

        ${ob.mode === "couple"
          ? `<div class="preview-banner stack-xs">
              <div class="kicker-upper" style="color:var(--accent);">Relationship Lens</div>
              <div class="seg-clean">
                ${Object.values(RELATIONSHIP_CONTEXTS).map(rc => `
                  <button type="button" data-onboard-action="set-ob-rel-ctx" data-ctx="${rc.id}"
                    class="seg-clean-btn ${ob.relationshipContext === rc.id ? "active" : ""}">
                    ${escHtml(rc.label)}
                  </button>
                `).join("")}
              </div>
              <div class="meta-line" style="font-size:0.78rem;">${escHtml(RELATIONSHIP_CONTEXTS[ob.relationshipContext].focusHint)}</div>
            </div>`
          : ""}

        <div class="${ob.mode === "couple" ? "cards-grid-2" : "stack-sm"}">
          ${renderPassportPersonCard("a", dA, ob.provA, true)}
          ${ob.mode === "couple"
            ? (activeB
                ? renderPassportPersonCard("b", dB, ob.provB, true)
                : `<div class="entry-choice-card stack-md" style="justify-content:center;text-align:center;">
                    <div class="kicker-upper" style="color:var(--accent);">Person 2 Next</div>
                    <h3 class="editorial-serif" style="margin:0;font-size:1.25rem;">Set Up the Second Person</h3>
                    <p class="subtitle-muted">Step through the same quick questions for your partner, friend, or collaborator.</p>
                    <button type="button" data-onboard-action="setup-person-b" class="btn-primary">
                      Set Up Person 2 &rarr;
                    </button>
                  </div>`)
            : ""}
        </div>

        ${!activeA
          ? `<div class="error-banner" role="alert">Every layer for ${escHtml(resolveDisplayLabel(dA, ob.mode, "a"))} is currently skipped. Add at least one layer before entering Meridian.</div>`
          : ""}
        ${ob.error ? `<div class="error-banner" role="alert">${escHtml(ob.error)}</div>` : ""}

        <div class="divider-top flex-between">
          ${ob.mode === "solo"
            ? `<button type="button" data-onboard-action="add-second-person" class="btn-quiet">
                + Add a Partner / Friend / Coworker
              </button>`
            : `<button type="button" data-onboard-action="step-back" class="btn-quiet-sm">&larr; Back</button>`}

          <div class="flex-wrap-gap">
            ${needPartnerSetup
              ? `<button type="button" data-onboard-action="setup-person-b" class="btn-primary">Continue to Person 2 &rarr;</button>`
              : `<button type="button" data-onboard-action="finish-passport" ${!activeA ? "disabled" : ""} class="btn-primary">
                  ${ob.mode === "couple" ? "Open Together View" : "Enter Meridian"} &rarr;
                </button>`}
          </div>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// Master Renderer & Event Wiring
// ============================================================================

let _appActions = {};

function triggerDirectionalSlide(el, dir) {
  if (!el || prefersReducedMotion()) return;
  el.classList.remove("slide-enter-forward", "slide-enter-back");
  void el.offsetWidth;
  el.classList.add(dir === "back" ? "slide-enter-back" : "slide-enter-forward");
}

function focusPrimaryInputIfDesktop(step) {
  const canHover = window.matchMedia && window.matchMedia("(hover: hover)").matches;
  if (!canHover) return;
  const map = {
    name: "obInpLabel",
    birth_date: "obInpDate",
    birth_time: "obInpTime",
    birth_city: "obInpCity"
  };
  const id = map[step];
  if (!id) return;
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    if (el && typeof el.focus === "function") {
      el.focus({ preventScroll: true });
    }
  });
}

export function renderOnboardingScreen() {
  const mount = document.getElementById("onboardingView");
  if (!mount) return;

  if (state.viewMode !== "onboarding") {
    mount.classList.add("hidden");
    mount.innerHTML = "";
    _obLastStageKey = "";
    _obQuizMountedKind = "";
    return;
  }

  mount.classList.remove("hidden");
  const ob = state.onboarding;
  ob.step = normalizeObStep(ob.step);
  const stageKey = `${ob.step}:${ob.subMode}:${ob.slot}`;
  const isFirstMount = !mount.querySelector("#obTopBar") || !mount.querySelector("#obStageSlot");

  if (isFirstMount) {
    mount.innerHTML = `
      <header id="obTopBar" class="onboarding-topbar">${renderStudioTopBarInner()}</header>
      <div class="onboarding-body"><div id="obStageSlot" class="onboarding-stage-slot"></div></div>
    `;
  } else {
    updateStudioTopBarInPlace();
  }

  const slotEl = document.getElementById("obStageSlot");

  if (
    ob.subMode === "quiz" &&
    (ob.step === "mbti" || ob.step === "enneagram" || ob.step === "instinct") &&
    _obQuizMountedKind === ob.step &&
    slotEl &&
    document.getElementById("obQuizQuestionSlot")
  ) {
    const m = getMetaForAssessmentStep(ob.step);
    const qState = getQuizQuestionState(ob.step, m);
    const phaseEl = document.getElementById("obQuizPhaseTitle");
    const countEl = document.getElementById("obQuizCountBadge");
    const fillEl = document.getElementById("obQuizProgressFill");
    const qSlot = document.getElementById("obQuizQuestionSlot");
    if (phaseEl) {
      phaseEl.textContent = `${m.title} \u00B7 ${qState.isWingPhase ? "Fine-Tuning Your Style" : (qState.qObj?.chapter || "Scenario")}`;
    }
    if (countEl) {
      countEl.textContent = qState.badgeText;
    }
    if (fillEl) {
      fillEl.style.transform = `scaleX(${qState.progressRatio.toFixed(4)})`;
    }
    if (qSlot) {
      qSlot.innerHTML = renderQuizQuestionSlotHtml(ob.step, qState);
      if (_obDir !== "stay") triggerDirectionalSlide(qSlot, _obDir);
    }
    return;
  }

  let bodyHtml = "";
  if (ob.step === "welcome") bodyHtml = renderWelcomeStep();
  else if (ob.step === "rel_context") bodyHtml = renderRelContextStep();
  else if (ob.step === "name") bodyHtml = renderNameStep();
  else if (ob.step === "birth_date") bodyHtml = renderBirthDateStep();
  else if (ob.step === "birth_time") bodyHtml = renderBirthTimeStep();
  else if (ob.step === "birth_city") bodyHtml = renderBirthCityStep();
  else if (ob.step === "lens") bodyHtml = renderLensStep();
  else if (ob.step === "mbti" || ob.step === "enneagram" || ob.step === "instinct") bodyHtml = renderAssessmentOrPickerStep(ob.step);
  else bodyHtml = renderSummaryStep();

  if (slotEl) {
    slotEl.innerHTML = bodyHtml;
    if (!isFirstMount && _obLastStageKey !== stageKey) {
      triggerDirectionalSlide(slotEl, _obDir);
    }
  }

  _obLastStageKey = stageKey;
  _obQuizMountedKind = ob.subMode === "quiz" ? ob.step : "";

  if (ob.step === "name") wireNameInput();
  else if (ob.step === "birth_date") wireBirthDateInput();
  else if (ob.step === "birth_time") wireBirthTimeInput();
  else if (ob.step === "birth_city") {
    wireOnboardingBirthCityInputs();
    refreshOnboardingBirthDynamic();
  }

  focusPrimaryInputIfDesktop(ob.step);

  const restoreInp = document.getElementById("obRestoreFileInput");
  if (restoreInp) {
    restoreInp.addEventListener("change", () => {
      const file = restoreInp.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = parsePassportBackup(String(reader.result || ""));
        if (!res.ok) {
          _appActions.showToast?.(res.error || "Invalid backup file.");
          return;
        }
        _appActions.applyImportedPassport?.(res.passport);
      };
      reader.readAsText(file);
    });
  }
  syncObSegThumbs(mount);
}

function wireNameInput() {
  const lbl = document.getElementById("obInpLabel");
  if (!lbl) return;
  lbl.addEventListener("input", () => {
    syncOnboardingBirthFromDom();
  });
  lbl.addEventListener("keydown", ev => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      document.querySelector("[data-onboard-action='next-from-name']")?.click();
    }
  });
}

function wireBirthDateInput() {
  const dateEl = document.getElementById("obInpDate");
  if (!dateEl) return;
  const h = () => {
    state.onboarding.error = "";
    syncOnboardingBirthFromDom();
    refreshOnboardingBirthDynamic();
  };
  dateEl.addEventListener("input", h);
  dateEl.addEventListener("change", h);
  dateEl.addEventListener("keydown", ev => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      document.querySelector("[data-onboard-action='next-from-birth-date']")?.click();
    }
  });
}

function wireBirthTimeInput() {
  const timeEl = document.getElementById("obInpTime");
  if (!timeEl) return;
  const h = () => {
    state.onboarding.error = "";
    const d = getObDraft();
    d.timeUnknown = false;
    syncOnboardingBirthFromDom();
    refreshOnboardingBirthDynamic();
  };
  timeEl.addEventListener("input", h);
  timeEl.addEventListener("change", h);
  timeEl.addEventListener("keydown", ev => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      document.querySelector("[data-onboard-action='next-from-birth-time']")?.click();
    }
  });
}

let obPointerInMenu = false;

function selectObCityMatch(picked) {
  const d = getObDraft();
  if (!d || !picked) return;
  applyCityToObDraft(d, picked);
  state.onboarding.error = "";
  const cityInp = document.getElementById("obInpCity");
  const latInp = document.getElementById("obInpLat");
  const loInp = document.getElementById("obInpLon");
  const utcSel = document.getElementById("obInpManualUtc");
  const resultsBox = document.getElementById("obCityResultsBox");
  if (cityInp) cityInp.value = picked.full;
  if (latInp) latInp.value = String(picked.lat);
  if (loInp) loInp.value = String(picked.lon);
  if (utcSel) utcSel.value = "";
  if (resultsBox) resultsBox.classList.add("hidden");
  refreshOnboardingBirthDynamic();
}

function wireOnboardingBirthCityInputs() {
  const utcEl = document.getElementById("obInpManualUtc");
  if (utcEl) {
    utcEl.addEventListener("change", () => {
      state.onboarding.error = "";
      syncOnboardingBirthFromDom();
      refreshOnboardingBirthDynamic();
    });
  }

  for (const id of ["obInpLat", "obInpLon"]) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.addEventListener("input", () => {
      const d = getObDraft();
      const la = document.getElementById("obInpLat");
      const lo = document.getElementById("obInpLon");
      if (d && la && lo && la.value !== "" && lo.value !== "") {
        d.lat = Number(la.value);
        d.lon = Number(lo.value);
        d.hasManualCoords = true;
        d.cityResolved = false;
        d.birthSkipped = false;
      }
      state.onboarding.error = "";
      refreshOnboardingBirthDynamic();
    });
  }

  const cityInp = document.getElementById("obInpCity");
  const resultsBox = document.getElementById("obCityResultsBox");
  if (cityInp && resultsBox) {
    const renderObDropdown = matches => {
      _obCityMatches = matches;
      if (!matches.length) {
        resultsBox.classList.add("hidden");
        resultsBox.innerHTML = "";
        return;
      }
      _obCityHighlightIdx = Math.max(0, Math.min(_obCityHighlightIdx, matches.length - 1));
      resultsBox.innerHTML = matches
        .map((m, i) => `
          <button type="button" class="city-option ${i === _obCityHighlightIdx ? "highlighted" : ""}" data-ob-city-idx="${i}">
            <div style="font-weight:600;">${escHtml(m.full)}</div>
            <div style="font-size:0.72rem;color:var(--ink-muted);">${escHtml(m.tz)} \u00B7 ${m.lat.toFixed(2)}\u00B0, ${m.lon.toFixed(2)}\u00B0</div>
          </button>
        `)
        .join("");
      resultsBox.classList.remove("hidden");

      resultsBox.querySelectorAll("[data-ob-city-idx]").forEach(btn => {
        btn.addEventListener("pointerdown", ev => {
          obPointerInMenu = true;
          if (ev.pointerType === "mouse") ev.preventDefault();
          setTimeout(() => { obPointerInMenu = false; }, 350);
        });
        btn.addEventListener("click", ev => {
          ev.preventDefault();
          obPointerInMenu = false;
          const picked = _obCityMatches[Number(btn.getAttribute("data-ob-city-idx"))];
          if (picked) selectObCityMatch(picked);
        });
      });
    };

    cityInp.addEventListener("input", async () => {
      const d = getObDraft();
      d.cityLabel = cityInp.value;
      d.cityResolved = false;
      d.hasManualCoords = false;
      state.onboarding.error = "";
      _obCityHighlightIdx = 0;
      if (!appData.citiesLoaded) {
        refreshOnboardingBirthDynamic();
        await ensureCitiesLoaded();
      }
      renderObDropdown(searchCities(cityInp.value, appData.cities, 8));
      refreshOnboardingBirthDynamic();
    });

    cityInp.addEventListener("keydown", ev => {
      if (!_obCityMatches.length || resultsBox.classList.contains("hidden")) {
        if (ev.key === "Enter") {
          ev.preventDefault();
          document.querySelector("[data-onboard-action='next-from-birth-city']")?.click();
        }
        return;
      }
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        _obCityHighlightIdx = (_obCityHighlightIdx + 1) % _obCityMatches.length;
        renderObDropdown(_obCityMatches);
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        _obCityHighlightIdx = (_obCityHighlightIdx - 1 + _obCityMatches.length) % _obCityMatches.length;
        renderObDropdown(_obCityMatches);
      } else if (ev.key === "Enter") {
        ev.preventDefault();
        const picked = _obCityMatches[_obCityHighlightIdx] || _obCityMatches[0];
        if (picked) selectObCityMatch(picked);
      }
    });

    cityInp.addEventListener("blur", () => {
      const d = getObDraft();
      setTimeout(() => {
        if (obPointerInMenu) return;
        resultsBox.classList.add("hidden");
        tryAutoResolveObCity(d, { updateDom: true });
        refreshOnboardingBirthDynamic();
      }, 150);
    });
  }
}

function commitPersonBAndExit(ob) {
  if (!hasAtLeastOneActiveMetric(ob.draftB)) {
    ob.error = "Add a birth date or at least one personality layer before saving.";
    renderOnboardingScreen();
    return;
  }
  ob.error = "";
  _appActions.commitPersonBAndReturnHome?.({
    personId: ob.editingPersonId,
    relationshipContext: ob.relationshipContext,
    inputA: !state.inputA && hasAtLeastOneActiveMetric(ob.draftA) ? cloneObj(ob.draftA) : null,
    provenanceA: !state.inputA ? cloneObj(ob.provA) : null,
    inputB: cloneObj(ob.draftB),
    provenanceB: cloneObj(ob.provB)
  });
}

function finishSingleMetricAndExit(ob) {
  if (ob.mode === "couple" && ob.slot === "b") {
    commitPersonBAndExit(ob);
    return;
  }
  if (!hasAtLeastOneActiveMetric(ob.draftA)) {
    _appActions.exitOnboardingToAlmanac?.();
    return;
  }
  ob.error = "";
  _appActions.commitOnboardingPassport?.({
    mode: ob.mode,
    relationshipContext: ob.relationshipContext,
    inputA: cloneObj(ob.draftA),
    inputB: ob.mode === "couple" && hasAtLeastOneActiveMetric(ob.draftB) ? cloneObj(ob.draftB) : null,
    provenanceA: cloneObj(ob.provA),
    provenanceB: cloneObj(ob.provB)
  });
}

function advanceOnboardingStep(nextStep, ob) {
  const isPersonB = ob.mode === "couple" && ob.slot === "b";
  if (isPersonB && nextStep === "summary") {
    commitPersonBAndExit(ob);
    return;
  }
  _obDir = "forward";
  ob.error = "";
  ob.manualReturnSubMode = "choose";
  ob.step = nextStep;
  ob.subMode = isPersonB && (nextStep === "mbti" || nextStep === "enneagram" || nextStep === "instinct")
    ? "manual"
    : "choose";
  if (nextStep === "enneagram") {
    const dNext = getObDraft();
    ob.selectedManualCore = dNext.ennCore || null;
    ob.selectedManualWing = dNext.ennWing || "";
  }
  renderOnboardingScreen();
}

export function setupOnboardingEvents(appActions) {
  _appActions = appActions || {};

  document.addEventListener("click", ev => {
    const btn = ev.target.closest("[data-onboard-action]");
    if (!btn) return;
    const act = btn.getAttribute("data-onboard-action");
    const ob = state.onboarding;

    if (act === "exit-to-almanac") {
      _appActions.exitOnboardingToAlmanac?.();
      return;
    }
    if (act === "trigger-restore") {
      document.getElementById("obRestoreFileInput")?.click();
      return;
    }
    if (act === "set-ob-rel-ctx") {
      const ctx = normalizeRelationshipContext(btn.getAttribute("data-ctx"));
      ob.relationshipContext = ctx;
      renderOnboardingScreen();
      return;
    }
    if (act === "start-solo") {
      _obDir = "forward";
      startOnboardingFlow({ step: "name", slot: "a", subMode: "choose", forceMode: "solo", returnView: "onboarding" });
      _appActions.render?.();
      return;
    }
    if (act === "pick-rel-context-step") {
      const ctx = normalizeRelationshipContext(btn.getAttribute("data-ctx"));
      ob.relationshipContext = ctx;
      _obDir = "forward";
      ob.step = "name";
      ob.error = "";
      renderOnboardingScreen();
      return;
    }
    if (act === "step-back") {
      if (ob.returnAfterConfirm) {
        _appActions.exitOnboardingToAlmanac?.();
        return;
      }
      syncOnboardingBirthFromDom();
      const d = getObDraft();
      const prev = getPrevStepBefore(ob.step, ob, d);
      if (prev === "__exit__") {
        _appActions.exitOnboardingToAlmanac?.();
        return;
      }
      if (ob.step === "rel_context" && prev === "summary") {
        ob.mode = "solo";
        ob.slot = "a";
      }
      _obDir = "back";
      ob.step = prev;
      const isPersonBPrev = ob.mode === "couple" && ob.slot === "b" && (prev === "mbti" || prev === "enneagram" || prev === "instinct");
      ob.subMode = isPersonBPrev ? "manual" : "choose";
      ob.manualReturnSubMode = "choose";
      if (prev === "enneagram") {
        const dPrev = getObDraft();
        ob.selectedManualCore = dPrev.ennCore || null;
        ob.selectedManualWing = dPrev.ennWing || "";
      }
      ob.error = "";
      renderOnboardingScreen();
      return;
    }
    if (act === "next-from-name") {
      syncOnboardingBirthFromDom();
      _obDir = "forward";
      ob.error = "";
      ob.step = "birth_date";
      renderOnboardingScreen();
      return;
    }
    if (act === "skip-birth") {
      syncOnboardingBirthFromDom();
      const d = getObDraft();
      d.birthSkipped = true;
      advanceOnboardingStep("mbti", ob);
      return;
    }
    if (act === "next-from-birth-date") {
      syncOnboardingBirthFromDom();
      const d = getObDraft();
      const err = validateObStep("birth_date", d);
      if (err) {
        ob.error = err;
        refreshOnboardingBirthDynamic();
        return;
      }
      d.birthSkipped = false;
      ob.error = "";
      _obDir = "forward";
      ob.step = "birth_time";
      renderOnboardingScreen();
      return;
    }
    if (act === "birth-time-unknown") {
      const d = getObDraft();
      const isB = ob.mode === "couple" && ob.slot === "b";
      d.timeUnknown = true;
      d.timeStr = "";
      d.birthSkipped = false;
      ob.error = "";
      if (isB) {
        d.houseSystem = ob.draftA?.houseSystem || state.inputA?.houseSystem || "placidus";
        advanceOnboardingStep("mbti", ob);
        return;
      }
      _obDir = "forward";
      ob.step = "lens";
      renderOnboardingScreen();
      return;
    }
    if (act === "next-from-birth-time") {
      syncOnboardingBirthFromDom();
      const d = getObDraft();
      const err = validateObStep("birth_time", d);
      if (err) {
        ob.error = err;
        refreshOnboardingBirthDynamic();
        return;
      }
      d.timeUnknown = false;
      d.birthSkipped = false;
      ob.error = "";
      _obDir = "forward";
      ob.step = "birth_city";
      renderOnboardingScreen();
      return;
    }
    if (act === "toggle-ob-geo") {
      _obShowAdvancedGeo = !_obShowAdvancedGeo;
      const dr = document.getElementById("obTzCoordDrawer");
      if (dr) dr.classList.toggle("is-open", _obShowAdvancedGeo);
      btn.setAttribute("aria-expanded", _obShowAdvancedGeo ? "true" : "false");
      return;
    }
    if (act === "reset-auto-tz") {
      const d = getObDraft();
      d.manualOffsetMinutes = null;
      d.manualTzCode = "";
      const sel = document.getElementById("obInpManualUtc");
      if (sel) sel.value = "";
      refreshOnboardingBirthDynamic();
      return;
    }
    if (act === "next-from-birth-city") {
      syncOnboardingBirthFromDom();
      const d = getObDraft();
      tryAutoResolveObCity(d, { updateDom: true });
      const err = validateObStep("birth_city", d);
      if (err) {
        ob.error = err;
        refreshOnboardingBirthDynamic();
        return;
      }
      d.birthSkipped = false;
      ob.error = "";
      if (ob.mode === "couple" && ob.slot === "b") {
        d.houseSystem = ob.draftA?.houseSystem || state.inputA?.houseSystem || "placidus";
        advanceOnboardingStep("mbti", ob);
        return;
      }
      _obDir = "forward";
      ob.step = "lens";
      renderOnboardingScreen();
      return;
    }
    if (act === "pick-lens") {
      const sys = btn.getAttribute("data-sys") || "placidus";
      getObDraft().houseSystem = sys;
      if (ob.draftA && ob.slot === "a") ob.draftA.houseSystem = sys;
      if (ob.draftB && ob.slot === "b") ob.draftB.houseSystem = sys;
      advanceOnboardingStep("mbti", ob);
      return;
    }
    if (act === "skip-lens-next") {
      advanceOnboardingStep("mbti", ob);
      return;
    }
    if (act === "keep-metric") {
      if (ob.returnAfterConfirm) {
        _appActions.exitOnboardingToAlmanac?.();
        return;
      }
      const k = btn.getAttribute("data-kind");
      const d = getObDraft();
      advanceOnboardingStep(getNextStepAfter(k, d), ob);
      return;
    }
    if (act === "skip-metric") {
      if (ob.returnAfterConfirm) {
        _appActions.exitOnboardingToAlmanac?.();
        return;
      }
      const k = btn.getAttribute("data-kind");
      const d = getObDraft();
      const prov = getObProv();
      if (k === "mbti" && !d.mbti) {
        prov.mbti = "skipped";
      } else if (k === "enneagram" && !d.ennCore) {
        prov.enneagram = "skipped";
        prov.wing = "skipped";
      } else if (k === "instinct" && !d.instinct) {
        prov.instinct = "skipped";
      }
      advanceOnboardingStep(getNextStepAfter(k, d), ob);
      return;
    }
    if (act === "save-person-b-home") {
      syncOnboardingBirthFromDom();
      if (ob.step === "enneagram" && ob.selectedManualCore && ENNEAGRAM_CORES[ob.selectedManualCore]) {
        const dB = getObDraft();
        dB.ennCore = ob.selectedManualCore;
        const validWings = ENNEAGRAM_CORES[ob.selectedManualCore].wings;
        dB.ennWing = validWings.includes(ob.selectedManualWing) ? ob.selectedManualWing : "";
        getObProv().enneagram = "manual";
        getObProv().wing = dB.ennWing ? "manual" : "skipped";
      }
      commitPersonBAndExit(ob);
      return;
    }
    if (act === "start-quiz") {
      const k = btn.getAttribute("data-kind");
      _obDir = "forward";
      ob.step = k;
      ob.subMode = "quiz";
      ob.manualReturnSubMode = "choose";
      ob.quizCursor = 0;
      ob.quizAnswers = {};
      ob.tiebreakerQuestion = null;
      ob.wingCore = null;
      ob.wingAnswers = {};
      ob.quizResult = null;
      renderOnboardingScreen();
      return;
    }
    if (act === "start-manual") {
      const k = btn.getAttribute("data-kind");
      _obDir = "forward";
      ob.manualReturnSubMode = ob.step === k && (ob.subMode === "quiz" || ob.subMode === "result") ? ob.subMode : "choose";
      ob.step = k;
      ob.subMode = "manual";
      if (k === "enneagram") {
        const dCur = getObDraft();
        ob.selectedManualCore = dCur.ennCore || null;
        ob.selectedManualWing = dCur.ennWing || "";
      }
      renderOnboardingScreen();
      return;
    }
    if (act === "back-from-manual") {
      _obDir = "back";
      ob.subMode = ob.manualReturnSubMode === "quiz" || ob.manualReturnSubMode === "result" ? ob.manualReturnSubMode : "choose";
      ob.manualReturnSubMode = "choose";
      renderOnboardingScreen();
      return;
    }
    if (act === "back-to-choose") {
      _obDir = "back";
      ob.manualReturnSubMode = "choose";
      ob.subMode = "choose";
      renderOnboardingScreen();
      return;
    }
    if (act === "instinct-next") {
      _obDir = "forward";
      if (ob.quizCursor + 1 < INSTINCT_SCENARIOS.length) {
        ob.quizCursor++;
        renderOnboardingScreen();
      } else {
        ob.quizResult = scoreInstinctAssessment(ob.quizAnswers);
        ob.subMode = "result";
        renderOnboardingScreen();
      }
      return;
    }
    if (act === "answer-quiz") {
      const k = btn.getAttribute("data-kind");
      const qid = btn.getAttribute("data-qid");
      const val = btn.getAttribute("data-val") ?? "";
      const isWing = btn.getAttribute("data-wing") === "1";

      if (k === "instinct") {
        const prev = ob.quizAnswers[qid] && typeof ob.quizAnswers[qid] === "object"
          ? ob.quizAnswers[qid]
          : { most: "", least: "" };
        if (prev.most && prev.least) {
          if (prev.least === val) {
            ob.quizAnswers[qid] = { most: prev.most, least: "" };
          } else if (prev.most === val) {
            ob.quizAnswers[qid] = { most: "", least: "" };
          } else {
            ob.quizAnswers[qid] = { most: val, least: "" };
          }
          _obDir = "stay";
          renderOnboardingScreen();
          return;
        }
        if (!prev.most) {
          ob.quizAnswers[qid] = { most: val, least: "" };
          _obDir = "stay";
          renderOnboardingScreen();
          return;
        }
        if (prev.most === val) {
          ob.quizAnswers[qid] = { most: "", least: "" };
          _obDir = "stay";
          renderOnboardingScreen();
          return;
        }
        ob.quizAnswers[qid] = { most: prev.most, least: val };
        _obDir = "forward";
        if (ob.quizCursor + 1 < INSTINCT_SCENARIOS.length) {
          ob.quizCursor++;
          renderOnboardingScreen();
        } else {
          ob.quizResult = scoreInstinctAssessment(ob.quizAnswers);
          ob.subMode = "result";
          renderOnboardingScreen();
        }
        return;
      }

      if (isWing) ob.wingAnswers[qid] = val;
      else ob.quizAnswers[qid] = val;
      _obDir = "forward";

      if (k === "mbti") {
        const activeQs = getActiveMbtiScenarios(ob.quizAnswers);
        for (const q of MBTI_SCENARIOS) {
          if (q.tiebreakAxis && !activeQs.some(aq => aq.id === q.id)) {
            delete ob.quizAnswers[q.id];
          }
        }
        if (ob.quizCursor + 1 < activeQs.length) {
          ob.quizCursor++;
          renderOnboardingScreen();
        } else {
          ob.quizResult = scoreMbtiAssessment(ob.quizAnswers);
          ob.subMode = "result";
          renderOnboardingScreen();
        }
      } else if (k === "enneagram") {
        const info = getEnneagramPhaseInfo(ob);
        if (ob.quizCursor + 1 < info.coreCount) {
          ob.quizCursor++;
          renderOnboardingScreen();
        } else if (ob.quizCursor + 1 === info.coreCount) {
          if (info.needsTie) {
            ob.tiebreakerQuestion = buildEnneagramTiebreakerQuestion(info.preTieRes.rankedCores);
            ob.quizCursor = info.coreCount;
          } else {
            ob.tiebreakerQuestion = null;
            delete ob.quizAnswers[ENNEAGRAM_TIEBREAKER_ID];
            ob.wingCore = info.preTieRes.topCore.num;
            ob.quizResult = { ...info.preTieRes, selectedWing: "" };
            ob.quizCursor = info.wingCursor;
          }
          renderOnboardingScreen();
        } else if (info.needsTie && ob.quizCursor + 1 === info.wingCursor) {
          const coreRes = scoreEnneagramCore(ob.quizAnswers);
          ob.wingCore = coreRes.topCore.num;
          ob.quizResult = { ...coreRes, selectedWing: "" };
          ob.quizCursor = info.wingCursor;
          renderOnboardingScreen();
        } else {
          const coreRes = scoreEnneagramCore(ob.quizAnswers);
          const wingRes = scoreEnneagramWing(ob.wingCore || coreRes.topCore.num, ob.wingAnswers);
          ob.quizResult = { ...coreRes, selectedWing: wingRes.wing };
          ob.subMode = "result";
          renderOnboardingScreen();
        }
      }
      return;
    }
    if (act === "result-back") {
      const k = btn.getAttribute("data-kind") || ob.step;
      _obDir = "back";
      ob.subMode = "quiz";
      if (k === "mbti") {
        const activeQs = getActiveMbtiScenarios(ob.quizAnswers);
        ob.quizCursor = Math.max(0, activeQs.length - 1);
      } else if (k === "instinct") {
        ob.quizCursor = Math.max(0, INSTINCT_SCENARIOS.length - 1);
      } else if (k === "enneagram") {
        ob.quizCursor = getEnneagramPhaseInfo(ob).wingCursor;
      }
      renderOnboardingScreen();
      return;
    }
    if (act === "quiz-back") {
      _obDir = "back";
      if (ob.quizCursor > 0) {
        ob.quizCursor--;
        if (ob.step === "enneagram") {
          const info = getEnneagramPhaseInfo(ob);
          if (ob.quizCursor < info.wingCursor) {
            ob.wingAnswers = {};
          }
          if (ob.quizCursor < info.coreCount) {
            ob.tiebreakerQuestion = null;
            delete ob.quizAnswers[ENNEAGRAM_TIEBREAKER_ID];
          }
        }
        renderOnboardingScreen();
      } else {
        ob.subMode = "choose";
        renderOnboardingScreen();
      }
      return;
    }
    if (act === "pick-result-core") {
      const c = Number(btn.getAttribute("data-core"));
      if (ENNEAGRAM_CORES[c]) {
        ob.wingCore = c;
        ob.wingAnswers = {};
        if (ob.quizResult) ob.quizResult.selectedWing = "";
        renderOnboardingScreen();
      }
      return;
    }
    if (act === "set-result-wing") {
      if (ob.quizResult) ob.quizResult.selectedWing = btn.getAttribute("data-wing") || "";
      renderOnboardingScreen();
      return;
    }
    if (act === "confirm-quiz") {
      const k = btn.getAttribute("data-kind");
      const val = btn.getAttribute("data-val") || "";
      const d = getObDraft();
      const prov = getObProv();

      if (k === "mbti" && MBTI_TYPES[val]) {
        d.mbti = val;
        prov.mbti = "assessed";
      } else if (k === "enneagram") {
        const core = Number(val);
        if (ENNEAGRAM_CORES[core]) {
          d.ennCore = core;
          const validW = ENNEAGRAM_CORES[core].wings;
          const pickedW = ob.quizResult?.selectedWing || "";
          d.ennWing = validW.includes(pickedW) ? pickedW : "";
          prov.enneagram = "assessed";
          prov.wing = d.ennWing ? "assessed" : "skipped";
        }
      } else if (k === "instinct" && INSTINCT_STACKS[val]) {
        d.instinct = val;
        prov.instinct = "assessed";
      }
      if (ob.returnAfterConfirm) {
        finishSingleMetricAndExit(ob);
        return;
      }
      advanceOnboardingStep(getNextStepAfter(k, d), ob);
      return;
    }
    if (act === "pick-manual-mbti") {
      const code = btn.getAttribute("data-code") || "";
      if (MBTI_TYPES[code]) {
        const d = getObDraft();
        d.mbti = code;
        getObProv().mbti = "manual";
        if (ob.returnAfterConfirm) {
          finishSingleMetricAndExit(ob);
          return;
        }
        advanceOnboardingStep(getNextStepAfter("mbti", d), ob);
      }
      return;
    }
    if (act === "pick-manual-enn") {
      const core = Number(btn.getAttribute("data-core"));
      if (ENNEAGRAM_CORES[core]) {
        ob.selectedManualCore = core;
        if (ob.selectedManualWing && !ENNEAGRAM_CORES[core].wings.includes(ob.selectedManualWing)) {
          ob.selectedManualWing = "";
        }
        renderOnboardingScreen();
      }
      return;
    }
    if (act === "pick-manual-wing") {
      const w = btn.getAttribute("data-wing") || "";
      ob.selectedManualWing = w;
      renderOnboardingScreen();
      return;
    }
    if (act === "save-manual-enn") {
      const d = getObDraft();
      const core = ob.selectedManualCore || d.ennCore || null;
      if (core && ENNEAGRAM_CORES[core]) {
        d.ennCore = core;
        const validW = ENNEAGRAM_CORES[core].wings;
        d.ennWing = validW.includes(ob.selectedManualWing) ? ob.selectedManualWing : "";
        getObProv().enneagram = "manual";
        getObProv().wing = d.ennWing ? "manual" : "skipped";
      }
      if (ob.returnAfterConfirm) {
        finishSingleMetricAndExit(ob);
        return;
      }
      advanceOnboardingStep(getNextStepAfter("enneagram", d), ob);
      return;
    }
    if (act === "pick-manual-instinct") {
      const code = btn.getAttribute("data-code") || "";
      if (INSTINCT_STACKS[code]) {
        const d = getObDraft();
        d.instinct = code;
        getObProv().instinct = "manual";
        if (ob.returnAfterConfirm) {
          finishSingleMetricAndExit(ob);
          return;
        }
        advanceOnboardingStep(getNextStepAfter("instinct", d), ob);
      }
      return;
    }
    if (act === "edit-slot-step") {
      _obDir = "back";
      ob.slot = btn.getAttribute("data-slot") === "b" ? "b" : "a";
      const targetStep = normalizeObStep(btn.getAttribute("data-step") || "name");
      ob.step = targetStep;
      ob.subMode = ob.mode === "couple" && ob.slot === "b" && (targetStep === "mbti" || targetStep === "enneagram" || targetStep === "instinct")
        ? "manual"
        : "choose";
      ob.manualReturnSubMode = "choose";
      const dEdit = getObDraft();
      ob.selectedManualCore = dEdit.ennCore || null;
      ob.selectedManualWing = dEdit.ennWing || "";
      ob.error = "";
      renderOnboardingScreen();
      return;
    }
    if (act === "setup-person-b" || act === "add-second-person") {
      _obDir = "forward";
      ob.mode = "couple";
      ob.slot = "b";
      ob.editingPersonId = null;
      ob.draftB = createEmptyInputDraft();
      ob.provB = createEmptyProvenance();
      ob.selectedManualCore = null;
      ob.selectedManualWing = "";
      ob.manualReturnSubMode = "choose";
      ob.step = "rel_context";
      ob.subMode = "choose";
      ob.error = "";
      renderOnboardingScreen();
      return;
    }
    if (act === "download-backup") {
      const json = serializePassportBackup({
        mode: ob.mode,
        relationshipContext: ob.relationshipContext,
        theme: state.theme,
        inputA: ob.draftA,
        inputB: ob.draftB,
        provenanceA: ob.provA,
        provenanceB: ob.provB,
        savedPeople: state.savedPeople,
        activePersonId: state.activePersonId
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
      _appActions.showToast?.("Downloaded Passport JSON backup.");
      return;
    }
    if (act === "finish-passport") {
      const dA = ob.draftA;
      if (!hasAtLeastOneActiveMetric(dA)) {
        ob.error = "Add at least one layer before entering Meridian.";
        renderOnboardingScreen();
        return;
      }
      _appActions.commitOnboardingPassport?.({
        mode: ob.mode,
        relationshipContext: ob.relationshipContext,
        inputA: cloneObj(dA),
        inputB: ob.mode === "couple" && hasAtLeastOneActiveMetric(ob.draftB) ? cloneObj(ob.draftB) : null,
        provenanceA: cloneObj(ob.provA),
        provenanceB: cloneObj(ob.provB)
      });
    }
  });
}

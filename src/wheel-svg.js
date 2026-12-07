// Vector SVG Chart Renderers for Meridian v2:
// 1. Natal Wheel (Placidus / Whole-Sign / Solar) + House-Free Magi Symmetrical Polygon Wheel (Geo & Helio)
// 2. Concentric Bi-Wheel (Couple Synastry & Personal Transits)
// 3. Folded 0..28 deg Absolute Declination Scale (|dec|, North left / South right)
// 4. Interactive 6-Month Outer-Planet Chapter Timeline

import { SIGNS, formatLon, normalizeDeg } from "./ephemeris.js";
import { BODY_PATHS, ZODIAC_PATHS, renderVectorGlyph } from "./glyph-vectors.js";
import { GEO_BODY_IDS, HELIO_BODY_IDS, MAGI_ASPECT_META } from "./magi.js";
import { ASPECT_META, PLANET_IDS, QUINCUNX_HINT } from "./patterns.js";

const ELEMENT_COLOR_VAR = {
  Fire: "--fire",
  Earth: "--earth",
  Air: "--air",
  Water: "--water"
};

function escAttr(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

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

export function computeDisplayPositions(planetItems, baseTrackR = 196, innerTrackR = 166) {
  const list = planetItems
    .filter(Boolean)
    .map(p => ({ id: p.id, lon: p.lon, dispLon: p.lon, trackR: baseTrackR }));
  list.sort((a, b) => a.lon - b.lon);
  const minSep = 11.5;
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
    if (list.length > 1 && normalizeDeg(cur.lon - prev.lon) < 7) {
      cur.trackR = prev.trackR === baseTrackR ? innerTrackR : baseTrackR;
    }
  }
  const map = {};
  for (const item of list) map[item.id] = item;
  return map;
}

function renderZodiacRing(cx, cy, rIn, rOut, asc) {
  let svg = "";
  const rGlyph = rIn + (rOut - rIn) * 0.67;
  const rAbbr = rIn + (rOut - rIn) * 0.27;
  for (let s = 0; s < 12; s++) {
    const startLon = s * 30;
    const endLon = (s + 1) * 30;
    const sign = SIGNS[s];
    const colorVar = ELEMENT_COLOR_VAR[sign.el];
    const path = wedgePath(cx, cy, rIn, rOut, startLon, endLon, asc);
    const glyphPt = polar(cx, cy, rGlyph, startLon + 15, asc);
    const abbrPt = polar(cx, cy, rAbbr, startLon + 15, asc);
    svg += `
      <g class="wheel-sign"
        data-tip-title="${escAttr(`${sign.name} (${sign.mod} ${sign.el})`)}"
        data-tip-meaning="${escAttr(sign.signHint)}"
        data-tip-placement="${escAttr(`${startLon}\u00B0 to ${endLon}\u00B0 tropical ecliptic`)}"
        data-tip-hint="Click any planet inside this sign to read its guide">
        <path d="${path}" fill="color-mix(in srgb, var(${colorVar}) 14%, var(--surface))" stroke="var(--border)" stroke-width="1" />
        ${renderVectorGlyph(ZODIAC_PATHS[sign.name], glyphPt.x, glyphPt.y, 15, `var(${colorVar})`, 1.8)}
        <text x="${abbrPt.x.toFixed(1)}" y="${abbrPt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central"
          fill="var(--ink-muted)" font-size="8.2" font-weight="700" letter-spacing="0.5">${sign.abbr}</text>
      </g>
    `;
  }
  return svg;
}

export function renderNatalWheelSVG(profile, { selected, aspectFilter = "patterns", magiFrame = "geo" } = {}) {
  const cx = 325;
  const cy = 325;
  const isMagi = profile.effectiveHouseSystem === "magi";
  const isHelio = isMagi && magiFrame === "helio";
  const asc = isMagi ? 0 : profile.ascDeg;
  const itemsMap = isHelio ? profile.helioItems : profile.items;

  const focusNodes = new Set();
  let focusHouseNum = null;
  if (selected) {
    if (selected.kind === "planet" || selected.kind === "angle") {
      focusNodes.add(selected.id);
      focusHouseNum = selected.house;
    } else if (selected.kind === "house") {
      focusHouseNum = selected.num;
      for (const occ of selected.occupants || []) focusNodes.add(occ);
      if (selected.ruler) focusNodes.add(selected.ruler);
    } else if (selected.kind === "pattern") {
      for (const n of selected.nodes || []) focusNodes.add(n);
    }
  }

  const zodiacSvg = renderZodiacRing(cx, cy, 250, 294, asc);

  let ticksSvg = "";
  for (let d = 0; d < 360; d += 5) {
    const r1 = d % 30 === 0 ? 236 : d % 10 === 0 ? 242 : 246;
    const p1 = polar(cx, cy, r1, d, asc);
    const p2 = polar(cx, cy, 250, d, asc);
    ticksSvg += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="var(--ink-muted)" stroke-opacity="${d % 30 === 0 ? 0.65 : 0.32}" stroke-width="${d % 30 === 0 ? 1.3 : 0.8}" />`;
  }

  let housesSvg = "";
  const innerChordR = isMagi ? 148 : 126;

  if (!isMagi && Array.isArray(profile.cusps) && profile.houses.length === 12) {
    for (let i = 0; i < 12; i++) {
      const h = profile.houses[i];
      const startLon = profile.cusps[i];
      const endLon = profile.cusps[(i + 1) % 12];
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
        ? "Holds " + h.occupants.map(oid => profile.items[oid]?.name || oid).join(", ")
        : "Open arena (stewarded via " + (profile.items[h.ruler]?.name || h.ruler) + ")";

      housesSvg += `
        <g class="wheel-wedge" data-action="select-item" data-id="${h.id}"
          data-tip-title="${escAttr(`${h.name} \u00B7 ${h.shortLabel}`)}"
          data-tip-meaning="${escAttr(h.arena)}"
          data-tip-placement="${escAttr(`${h.cuspSign} \u00B7 ${occNames}`)}"
          data-tip-hint="Click to read the ${escAttr(h.name)} guide">
          <path d="${path}" fill="${fillCol}" stroke="${strokeCol}" stroke-width="${strokeW}" />
          <line x1="${cuspIn.x.toFixed(1)}" y1="${cuspIn.y.toFixed(1)}" x2="${cuspOut.x.toFixed(1)}" y2="${cuspOut.y.toFixed(1)}"
            stroke="${isAngular ? "var(--ink)" : "var(--border-strong)"}" stroke-width="${isAngular ? 1.8 : 1}" stroke-opacity="${isAngular ? 0.72 : 0.75}" />
          <text x="${numPt.x.toFixed(1)}" y="${numPt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central"
            fill="${isSelectedHouse ? "var(--accent)" : "var(--ink-muted)"}" font-size="11.5" font-weight="${isSelectedHouse ? "700" : "600"}">${h.num}</text>
        </g>
      `;
    }
  } else {
    // House-free Magi track ring with subtle 0 deg Aries / Libra / Cancer / Capricorn cardinal guide crosshairs
    for (const cardLon of [0, 90, 180, 270]) {
      const pIn = polar(cx, cy, innerChordR, cardLon, asc);
      const pOut = polar(cx, cy, 236, cardLon, asc);
      housesSvg += `<line x1="${pIn.x.toFixed(1)}" y1="${pIn.y.toFixed(1)}" x2="${pOut.x.toFixed(1)}" y2="${pOut.y.toFixed(1)}" stroke="var(--border)" stroke-dasharray="3,4" stroke-width="1" />`;
    }
  }

  const svgDefs = `
    <defs>
      <radialGradient id="meridianVaultGrad" cx="50%" cy="46%" r="58%">
        <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.08" />
        <stop offset="55%" stop-color="var(--air)" stop-opacity="0.025" />
        <stop offset="100%" stop-color="var(--bg)" stop-opacity="0.92" />
      </radialGradient>
      <radialGradient id="meridianRingGrad" cx="50%" cy="50%" r="52%">
        <stop offset="72%" stop-color="var(--surface-solid)" stop-opacity="0.90" />
        <stop offset="100%" stop-color="var(--surface-elevated)" stop-opacity="0.96" />
      </radialGradient>
      <filter id="meridianNodeGlow" x="-45%" y="-45%" width="190%" height="190%">
        <feDropShadow dx="0" dy="0" stdDeviation="3.4" flood-color="var(--accent)" flood-opacity="0.42" />
      </filter>
    </defs>
  `;

  let polygonsSvg = "";
  if (isMagi && aspectFilter !== "hide") {
    const activePolys = isHelio ? (profile.magi?.helioPolygons || []) : (profile.magi?.geoPolygons || []);
    const polysToDraw = selected?.kind === "pattern"
      ? activePolys.filter(p => p.id === selected.id)
      : activePolys.slice(0, 2);

    polysToDraw.forEach((poly, idx) => {
      const ordered = poly.orderedNodes || poly.nodes || [];
      const pts = ordered
        .map(nid => itemsMap[nid])
        .filter(Boolean)
        .map(item => polar(cx, cy, innerChordR - 4, item.lon, asc));
      if (pts.length >= 3) {
        const ptStr = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
        const isSelPoly = selected?.id === poly.id;
        const fillOpacity = isSelPoly ? "0.18" : idx === 0 ? "0.10" : "0.05";
        const strokeOpacity = isSelPoly ? "0.92" : "0.45";
        polygonsSvg += `
          <g class="wheel-aspect-hit" data-action="select-item" data-id="${poly.id}"
            data-tip-title="${escAttr(poly.name)}"
            data-tip-meaning="${escAttr(poly.subtitle)}"
            data-tip-placement="${escAttr(`${poly.shortRole} \u00B7 Avg \u0394 ${poly.avgOrb}\u00B0`)}"
            data-tip-hint="Click to inspect this symmetrical polygon">
            <polygon points="${ptStr}"
              fill="var(--accent)" fill-opacity="${fillOpacity}"
              stroke="var(--accent)" stroke-opacity="${strokeOpacity}"
              stroke-width="${isSelPoly ? "2.2" : "1.3"}" />
          </g>
        `;
      }
    });
  }

  // Aspect Chords
  let aspectsSvg = "";
  if (aspectFilter !== "hide") {
    const allAspects = isMagi
      ? (isHelio ? profile.magi?.helioAspects || [] : profile.magi?.geoAspects || [])
      : profile.aspects || [];

    for (const asp of allAspects) {
      const meta = isMagi
        ? (MAGI_ASPECT_META[asp.type] || { colorVar: "--accent", dash: "", friendlyTag: asp.type })
        : ASPECT_META[asp.type];
      if (!meta) continue;
      const hintMeta = asp.type === "Quincunx" ? QUINCUNX_HINT : (ASPECT_META[asp.type] || QUINCUNX_HINT);

      const touchesSelected = focusNodes.has(asp.a) || focusNodes.has(asp.b);
      const bothInPattern = selected?.kind === "pattern" && focusNodes.has(asp.a) && focusNodes.has(asp.b);
      const inTightSig = isMagi ? asp.orb <= 2.2 : asp.orb <= 4.5;
      if (aspectFilter === "patterns" && !inTightSig && !touchesSelected) continue;
      if (aspectFilter === "selected" && !touchesSelected) continue;

      const itemA = itemsMap[asp.a];
      const itemB = itemsMap[asp.b];
      if (!itemA || !itemB) continue;
      const pa = polar(cx, cy, innerChordR - 4, itemA.lon, asc);
      const pb = polar(cx, cy, innerChordR - 4, itemB.lon, asc);

      let opacity = asp.isExactPrecision ? 0.68 : 0.40;
      let width = asp.isExactPrecision ? 1.8 : 1.2;
      if (selected?.kind === "pattern") {
        opacity = bothInPattern ? 0.95 : 0.14;
        width = bothInPattern ? 2.4 : 0.9;
      } else if (focusNodes.size > 0) {
        opacity = touchesSelected ? 0.94 : 0.16;
        width = touchesSelected ? 2.2 : 0.9;
      }
      const nextTarget = selected?.id === asp.a ? asp.b : asp.a;
      aspectsSvg += `
        <g class="wheel-aspect-hit" data-action="select-item" data-id="${nextTarget}"
          data-tip-title="${escAttr(`${itemA.name} ${asp.type} ${itemB.name}`)}"
          data-tip-meaning="${escAttr(hintMeta.plainHint)}"
          data-tip-placement="${escAttr(`\u0394 ${asp.orbText}${asp.isExactPrecision ? " (Exact Precision)" : ""} \u00B7 ${meta.friendlyTag}`)}"
          data-tip-hint="Click to jump to ${escAttr(itemsMap[nextTarget]?.name || nextTarget)}">
          <line x1="${pa.x.toFixed(1)}" y1="${pa.y.toFixed(1)}" x2="${pb.x.toFixed(1)}" y2="${pb.y.toFixed(1)}"
            stroke="var(${meta.colorVar})" stroke-opacity="${opacity}" stroke-width="${width}" ${meta.dash ? `stroke-dasharray="${meta.dash}"` : ""} />
          <line x1="${pa.x.toFixed(1)}" y1="${pa.y.toFixed(1)}" x2="${pb.x.toFixed(1)}" y2="${pb.y.toFixed(1)}"
            stroke="transparent" stroke-width="11" />
        </g>
      `;
    }
  }

  const bodyKeys = isHelio ? HELIO_BODY_IDS : (isMagi ? GEO_BODY_IDS : PLANET_IDS);
  const planetList = bodyKeys.map(k => itemsMap[k]).filter(Boolean);
  const dispMap = computeDisplayPositions(planetList, isMagi ? 204 : 196, isMagi ? 176 : 168);

  let planetsSvg = "";
  for (const pItem of planetList) {
    const dInfo = dispMap[pItem.id];
    const trueRim = polar(cx, cy, 236, pItem.lon, asc);
    const innerTick = polar(cx, cy, innerChordR, pItem.lon, asc);
    const nodePt = polar(cx, cy, dInfo.trackR, dInfo.dispLon, asc);
    const isFocused = focusNodes.has(pItem.id);
    const isDirectlySelected = selected?.id === pItem.id;
    const nodeBg = isDirectlySelected
      ? "var(--accent)"
      : isFocused
        ? "color-mix(in srgb, var(--accent) 26%, var(--surface))"
        : "var(--surface)";
    const nodeStroke = isDirectlySelected || isFocused ? "var(--accent)" : "var(--border-strong)";
    const glyphColor = isDirectlySelected ? "var(--accent-ink)" : "var(--ink)";
    const tipTitle = `${pItem.name}${pItem.rx ? " (Retrograde)" : ""} \u00B7 ${pItem.shortRole}`;
    const tipPlace = isHelio
      ? `${pItem.signLabel} \u00B7 Lat ${pItem.hlatLabel}`
      : isMagi
        ? `${pItem.signLabel} \u00B7 Dec ${pItem.decLabel}`
        : `${pItem.signLabel}${pItem.house ? ` \u00B7 House ${pItem.house}` : ""}`;

    planetsSvg += `
      <g class="wheel-node" data-action="select-item" data-id="${pItem.id}"
        data-tip-title="${escAttr(tipTitle)}"
        data-tip-meaning="${escAttr(pItem.roleHint)}"
        data-tip-placement="${escAttr(tipPlace)}"
        data-tip-hint="Click to open full reading">
        <line x1="${trueRim.x.toFixed(1)}" y1="${trueRim.y.toFixed(1)}" x2="${nodePt.x.toFixed(1)}" y2="${nodePt.y.toFixed(1)}"
          stroke="${isDirectlySelected ? "var(--accent)" : "var(--ink-muted)"}" stroke-opacity="${isDirectlySelected ? 0.92 : 0.48}" stroke-width="1.1" stroke-dasharray="2,2" />
        <circle cx="${trueRim.x.toFixed(1)}" cy="${trueRim.y.toFixed(1)}" r="2.8" fill="var(--accent)" />
        <circle cx="${innerTick.x.toFixed(1)}" cy="${innerTick.y.toFixed(1)}" r="2" fill="var(--ink-muted)" fill-opacity="0.45" />
        ${isDirectlySelected ? `<circle cx="${nodePt.x.toFixed(1)}" cy="${nodePt.y.toFixed(1)}" r="22" class="wheel-node-active-ring" fill="none" stroke="var(--accent)" stroke-opacity="0.38" stroke-width="1.6" />` : ""}
        <circle cx="${nodePt.x.toFixed(1)}" cy="${nodePt.y.toFixed(1)}" r="22" fill="transparent" />
        <circle cx="${nodePt.x.toFixed(1)}" cy="${nodePt.y.toFixed(1)}" r="${isDirectlySelected ? 16.5 : 14}"
          fill="${nodeBg}" stroke="${nodeStroke}" stroke-width="${isDirectlySelected ? 2.2 : 1.35}"
          ${isDirectlySelected ? `filter="url(#meridianNodeGlow)"` : ""} />
        ${renderVectorGlyph(BODY_PATHS[pItem.id], nodePt.x, nodePt.y, isDirectlySelected ? 15.5 : 14.2, glyphColor, 1.85)}
        ${pItem.rx ? `<text x="${(nodePt.x + 11).toFixed(1)}" y="${(nodePt.y - 11).toFixed(1)}" fill="var(--fire)" font-size="9.5" font-weight="700">Rx</text>` : ""}
      </g>
    `;
  }

  let anglesSvg = "";
  if (!isMagi && !profile.timeUnknown && profile.items.asc && profile.items.mc) {
    const ascItem = profile.items.asc;
    const mcItem = profile.items.mc;
    const dscLon = normalizeDeg(ascItem.lon + 180);
    const icLon = normalizeDeg(mcItem.lon + 180);
    const angles = [
      { target: "asc", label: "ASC", lon: ascItem.lon, title: `Ascendant (Rising) \u00B7 ${ascItem.signLabel}`, meaning: ascItem.roleHint, placement: "1st House Horizon" },
      { target: "house-7", label: "DSC", lon: dscLon, title: `Descendant \u00B7 ${formatLon(dscLon)}`, meaning: "The partnership horizon opposite your Rising sign.", placement: "7th House Horizon" },
      { target: "mc", label: "MC", lon: mcItem.lon, title: `Midheaven (MC) \u00B7 ${mcItem.signLabel}`, meaning: mcItem.roleHint, placement: "Meridian Peak" },
      { target: "house-4", label: "IC", lon: icLon, title: `Imum Coeli (IC) \u00B7 ${formatLon(icLon)}`, meaning: "Home base, private roots, and family foundation.", placement: "4th House Anchor" }
    ];
    for (const ang of angles) {
      const pt = polar(cx, cy, 310, ang.lon, asc);
      const rimPt = polar(cx, cy, 294, ang.lon, asc);
      const isSel = selected?.id === ang.target;
      anglesSvg += `
        <g class="wheel-node" data-action="select-item" data-id="${ang.target}"
          data-tip-title="${escAttr(ang.title)}"
          data-tip-meaning="${escAttr(ang.meaning)}"
          data-tip-placement="${escAttr(ang.placement)}"
          data-tip-hint="Click to inspect">
          <line x1="${rimPt.x.toFixed(1)}" y1="${rimPt.y.toFixed(1)}" x2="${pt.x.toFixed(1)}" y2="${pt.y.toFixed(1)}" stroke="var(--ink)" stroke-width="1.4" stroke-opacity="0.65" />
          <rect x="${(pt.x - 19).toFixed(1)}" y="${(pt.y - 10).toFixed(1)}" width="38" height="20" rx="10"
            fill="${isSel ? "var(--accent)" : "var(--surface-elevated)"}" stroke="${isSel ? "var(--accent)" : "var(--border-strong)"}" stroke-width="1.15" />
          <text x="${pt.x.toFixed(1)}" y="${pt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central"
            fill="${isSel ? "var(--accent-ink)" : "var(--ink)"}" font-size="10" font-weight="700">${ang.label}</text>
        </g>
      `;
    }
  } else if (isMagi) {
    // Anchor badge at 9 o'clock showing 0 deg Aries Horizon
    const ariesPt = polar(cx, cy, 311, 0, 0);
    anglesSvg += `
      <rect x="${(ariesPt.x - 22).toFixed(1)}" y="${(ariesPt.y - 9.5).toFixed(1)}" width="44" height="19" rx="9.5"
        fill="var(--surface-elevated)" stroke="var(--border-strong)" stroke-width="1" />
      <text x="${ariesPt.x.toFixed(1)}" y="${ariesPt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central"
        fill="var(--ink-muted)" font-size="8.8" font-weight="700">0\u00B0 ARI</text>
    `;
  }

  const centerHub = isHelio
    ? `<circle cx="${cx}" cy="${cy}" r="22" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.45" stroke-width="1" />
       <circle cx="${cx}" cy="${cy}" r="16" fill="var(--surface-solid)" stroke="var(--accent)" stroke-width="1.35" filter="url(#meridianNodeGlow)" />
       ${renderVectorGlyph(BODY_PATHS.sun, cx, cy, 14.5, "var(--accent)", 1.9)}`
    : `<circle cx="${cx}" cy="${cy}" r="34" fill="none" stroke="var(--border)" stroke-width="0.9" stroke-dasharray="2,3" />
       <circle cx="${cx}" cy="${cy}" r="14" fill="none" stroke="var(--border-strong)" stroke-width="0.9" />
       <line x1="${cx - 10}" y1="${cy}" x2="${cx + 10}" y2="${cy}" stroke="var(--border-strong)" stroke-width="0.85" />
       <line x1="${cx}" y1="${cy - 10}" x2="${cx}" y2="${cy + 10}" stroke="var(--border-strong)" stroke-width="0.85" />
       <circle cx="${cx}" cy="${cy}" r="2.2" fill="var(--accent)" fill-opacity="0.7" />`;

  const ariaTitle = isHelio
    ? `${profile.name} Sun-Centered Magi Wheel`
    : isMagi
      ? `${profile.name} Symmetrical Magi Wheel`
      : `${profile.name} Natal Chart Wheel`;

  return `
    <svg viewBox="0 0 650 650" class="wheel-svg" role="img" aria-label="${escAttr(ariaTitle)}">
      ${svgDefs}
      <circle cx="${cx}" cy="${cy}" r="295" fill="url(#meridianRingGrad)" stroke="var(--border-strong)" stroke-opacity="0.62" stroke-width="1.1" />
      ${zodiacSvg}
      ${ticksSvg}
      ${housesSvg}
      <circle cx="${cx}" cy="${cy}" r="${innerChordR}" fill="url(#meridianVaultGrad)" stroke="var(--border-strong)" stroke-opacity="0.62" stroke-width="1.1" />
      ${polygonsSvg}
      ${aspectsSvg}
      ${centerHub}
      ${planetsSvg}
      ${anglesSvg}
    </svg>
  `;
}

export function renderConcentricBiWheelSVG({
  innerProfile,
  outerItemsMap,
  innerLabel = "Inner",
  outerLabel = "Outer",
  chords = [],
  activeChordId = null,
  chordAction = "select-synastry",
  outerNodeAction = null
}) {
  const cx = 325;
  const cy = 325;
  const isMagi = innerProfile.effectiveHouseSystem === "magi";
  const asc = isMagi ? 0 : innerProfile.ascDeg;

  const zodiacSvg = renderZodiacRing(cx, cy, 260, 298, asc);

  const innerList = PLANET_IDS.map(k => innerProfile.items[k]).filter(Boolean);
  const outerList = PLANET_IDS.map(k => outerItemsMap[k]).filter(Boolean);
  const dispInner = computeDisplayPositions(innerList, 174, 154);
  const dispOuter = computeDisplayPositions(outerList, 232, 214);

  let outerSvg = "";
  for (const bp of outerList) {
    const bd = dispOuter[bp.id];
    const bPt = polar(cx, cy, bd.trackR, bd.dispLon, asc);
    const actAttrs = outerNodeAction === "switch-b"
      ? `data-action="switch-to-item" data-slot="b" data-id="${bp.id}"`
      : `data-action="select-item" data-id="${bp.id}"`;
    outerSvg += `
      <g class="wheel-node" ${actAttrs}
        data-tip-title="${escAttr(`${outerLabel}: ${bp.name}${bp.rx ? " (Rx)" : ""}`)}"
        data-tip-meaning="${escAttr(bp.roleHint || "")}"
        data-tip-placement="${escAttr(bp.signLabel || "")}">
        <circle cx="${bPt.x.toFixed(1)}" cy="${bPt.y.toFixed(1)}" r="18" fill="transparent" />
        <circle cx="${bPt.x.toFixed(1)}" cy="${bPt.y.toFixed(1)}" r="12.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.6" />
        ${renderVectorGlyph(BODY_PATHS[bp.id], bPt.x, bPt.y, 13, "var(--ink)", 1.8)}
      </g>
    `;
  }

  let innerSvg = "";
  for (const ap of innerList) {
    const ad = dispInner[ap.id];
    const aPt = polar(cx, cy, ad.trackR, ad.dispLon, asc);
    const actAttrs = outerNodeAction === "switch-b"
      ? `data-action="switch-to-item" data-slot="a" data-id="${ap.id}"`
      : `data-action="inspect-item" data-id="${ap.id}"`;
    innerSvg += `
      <g class="wheel-node" ${actAttrs}
        data-tip-title="${escAttr(`${innerLabel}: ${ap.name}${ap.rx ? " (Rx)" : ""}`)}"
        data-tip-meaning="${escAttr(ap.roleHint || "")}"
        data-tip-placement="${escAttr(ap.signLabel || "")}">
        <circle cx="${aPt.x.toFixed(1)}" cy="${aPt.y.toFixed(1)}" r="18" fill="transparent" />
        <circle cx="${aPt.x.toFixed(1)}" cy="${aPt.y.toFixed(1)}" r="12.5" fill="var(--surface)" stroke="var(--air)" stroke-width="1.6" />
        ${renderVectorGlyph(BODY_PATHS[ap.id], aPt.x, aPt.y, 13, "var(--ink)", 1.8)}
      </g>
    `;
  }

  let chordsSvg = "";
  for (const chord of chords) {
    const itemIn = innerProfile.items[chord.a];
    const itemOut = outerItemsMap[chord.b];
    if (!itemIn || !itemOut) continue;
    const ptA = polar(cx, cy, 132, itemIn.lon, asc);
    const ptB = polar(cx, cy, 132, itemOut.lon, asc);
    const active = activeChordId === chord.id;
    chordsSvg += `
      <g class="wheel-aspect-hit" data-action="${escAttr(chordAction)}" data-id="${escAttr(chord.id)}"
        data-tip-title="${escAttr(chord.label || `${itemIn.name} - ${itemOut.name}`)}"
        data-tip-meaning="${escAttr(chord.sub || "Cross-ring aspect connection")}"
        data-tip-hint="Click to highlight">
        <line x1="${ptA.x.toFixed(1)}" y1="${ptA.y.toFixed(1)}" x2="${ptB.x.toFixed(1)}" y2="${ptB.y.toFixed(1)}"
          stroke="var(${chord.col || "--accent"})" stroke-opacity="${active ? 0.95 : 0.34}" stroke-width="${active ? 2.4 : 1.2}" />
        <line x1="${ptA.x.toFixed(1)}" y1="${ptA.y.toFixed(1)}" x2="${ptB.x.toFixed(1)}" y2="${ptB.y.toFixed(1)}"
          stroke="transparent" stroke-width="11" />
      </g>
    `;
  }

  return `
    <svg viewBox="0 0 650 650" class="wheel-svg" role="img" aria-label="${escAttr(`${innerLabel} and ${outerLabel} Concentric Bi-Wheel`)}">
      <defs>
        <radialGradient id="biWheelVault" cx="50%" cy="48%" r="55%">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.08" />
          <stop offset="100%" stop-color="var(--bg)" stop-opacity="0.96" />
        </radialGradient>
      </defs>
      <circle cx="${cx}" cy="${cy}" r="298" fill="var(--surface-solid)" fill-opacity="0.88" stroke="var(--border-strong)" stroke-opacity="0.58" stroke-width="1.1" />
      ${zodiacSvg}
      <circle cx="${cx}" cy="${cy}" r="260" fill="url(#biWheelVault)" stroke="var(--border)" stroke-width="1" />
      <circle cx="${cx}" cy="${cy}" r="202" fill="none" stroke="var(--border-strong)" stroke-opacity="0.65" stroke-dasharray="3,4" stroke-width="1" />
      <circle cx="${cx}" cy="${cy}" r="134" fill="var(--surface-solid)" fill-opacity="0.68" stroke="var(--border-strong)" stroke-opacity="0.58" stroke-width="1.1" />
      ${chordsSvg}
      ${outerSvg}
      ${innerSvg}
    </svg>
  `;
}

// Folded 0..28 deg Absolute Declination Scale (North on Left, South on Right).
// Doubles vertical degree resolution on mobile and aligns both Parallels and Contra-Parallels horizontally!
export function renderFoldedDeclinationScaleSVG(profile, { selectedId = "sun" } = {}) {
  const width = 640;
  const height = 490;
  const topPad = 48;
  const botPad = 28;
  const plotH = height - topPad - botPad;
  const maxDeg = 28;
  const cx = width / 2;

  const yForAbsDec = absDec => topPad + (1 - Math.min(maxDeg, Math.max(0, absDec)) / maxDeg) * plotH;

  let gridSvg = "";
  for (let d = 0; d <= maxDeg; d += 4) {
    const y = yForAbsDec(d);
    gridSvg += `
      <line x1="36" y1="${y.toFixed(1)}" x2="${width - 36}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-width="1" />
      <rect x="${(cx - 20).toFixed(1)}" y="${(y - 9).toFixed(1)}" width="40" height="18" rx="5" fill="var(--surface)" stroke="var(--border)" />
      <text x="${cx}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="var(--ink-muted)" font-size="10" font-weight="700">${d}\u00B0</text>
    `;
  }

  // 23 deg 26' Solar Tropics (Out-of-Bounds boundary)
  const yTrop = yForAbsDec(23.4393);
  gridSvg += `
    <line x1="36" y1="${yTrop.toFixed(1)}" x2="${width - 36}" y2="${yTrop.toFixed(1)}" stroke="var(--accent)" stroke-dasharray="4,3" stroke-opacity="0.65" stroke-width="1.2" />
    <text x="${width - 40}" y="${(yTrop - 7).toFixed(1)}" text-anchor="end" fill="var(--accent)" font-size="9.5" font-weight="600">23\u00B026' Tropics Limit</text>
  `;

  const bodies = GEO_BODY_IDS.map(k => profile.items[k]).filter(Boolean);
  const north = bodies.filter(b => b.dec >= 0).sort((a, b) => Math.abs(b.dec) - Math.abs(a.dec));
  const south = bodies.filter(b => b.dec < 0).sort((a, b) => Math.abs(b.dec) - Math.abs(a.dec));

  function layoutHemisphere(list, isNorth) {
    const placed = [];
    for (const item of list) {
      const trueY = yForAbsDec(Math.abs(item.dec));
      // Stagger horizontally across 2 lanes when close in |dec| so chips never collide
      let lane = 0;
      if (placed.some(p => p.lane === 0 && Math.abs(p.y - trueY) < 28)) {
        lane = 1;
      }
      const chipX = isNorth
        ? (lane === 0 ? cx - 98 : cx - 216)
        : (lane === 0 ? cx + 98 : cx + 216);
      placed.push({ item, trueY, y: trueY, lane, chipX });
    }
    return placed;
  }

  const placedN = layoutHemisphere(north, true);
  const placedS = layoutHemisphere(south, false);
  const posById = {};
  for (const p of [...placedN, ...placedS]) posById[p.item.id] = p;

  // Draw Parallel & Contra-Parallel connectors
  let linksSvg = "";
  for (const asp of (profile.magi?.decAspects || [])) {
    const pA = posById[asp.a];
    const pB = posById[asp.b];
    if (!pA || !pB) continue;
    const col = asp.type === "Parallel" ? "var(--aspect-trine)" : "var(--aspect-opp)";
    const dash = asp.type === "Contra-Parallel" ? `stroke-dasharray="4,3"` : "";
    linksSvg += `
      <line x1="${pA.chipX.toFixed(1)}" y1="${pA.trueY.toFixed(1)}" x2="${pB.chipX.toFixed(1)}" y2="${pB.trueY.toFixed(1)}"
        stroke="${col}" stroke-opacity="${asp.isExactPrecision ? 0.88 : 0.52}" stroke-width="${asp.isExactPrecision ? 2.1 : 1.3}" ${dash} />
    `;
  }

  let nodesSvg = "";
  for (const p of [...placedN, ...placedS]) {
    const b = p.item;
    const isSel = selectedId === b.id;
    const axisAnchorX = b.dec >= 0 ? cx - 22 : cx + 22;
    nodesSvg += `
      <g class="wheel-node" data-action="inspect-item" data-id="${b.id}"
        data-tip-title="${escAttr(`${b.name} \u00B7 ${b.decLabel}`)}"
        data-tip-meaning="${escAttr(b.roleHint)}"
        data-tip-placement="${escAttr(`${b.signLabel}${b.isOutOfBounds ? " \u00B7 Out of Bounds" : ""}`)}"
        data-tip-hint="Click to open full reading on wheel">
        <line x1="${axisAnchorX.toFixed(1)}" y1="${p.trueY.toFixed(1)}" x2="${p.chipX.toFixed(1)}" y2="${p.trueY.toFixed(1)}"
          stroke="var(--border-strong)" stroke-dasharray="2,2" stroke-width="1" />
        <rect x="${(p.chipX - 52).toFixed(1)}" y="${(p.trueY - 13).toFixed(1)}" width="104" height="26" rx="13"
          fill="${isSel ? "var(--accent)" : "var(--surface-soft)"}"
          stroke="${b.isOutOfBounds ? "var(--fire)" : isSel ? "var(--accent)" : "var(--border-strong)"}" stroke-width="1.3" />
        ${renderVectorGlyph(BODY_PATHS[b.id], p.chipX - 36, p.trueY, 13, isSel ? "var(--accent-ink)" : "var(--ink)", 1.8)}
        <text x="${(p.chipX - 24).toFixed(1)}" y="${p.trueY.toFixed(1)}" dominant-baseline="central"
          fill="${isSel ? "var(--accent-ink)" : "var(--ink)"}" font-size="10.2" font-weight="700">${escAttr(b.decLabel)}</text>
      </g>
    `;
  }

  return `
    <svg viewBox="0 0 ${width} ${height}" class="declination-svg" role="img" aria-label="Folded North and South Sky Latitude Ladder">
      <rect x="0" y="0" width="${width}" height="${height}" rx="20" fill="var(--surface-solid)" fill-opacity="0.68" stroke="var(--border)" stroke-opacity="0.55" />
      <text x="${cx - 110}" y="24" text-anchor="middle" fill="var(--air)" font-size="11.5" font-weight="700" letter-spacing="0.04em">NORTH SKY (+N)</text>
      <text x="${cx}" y="24" text-anchor="middle" fill="var(--ink-muted)" font-size="10.5" font-weight="700">|DEC|</text>
      <text x="${cx + 110}" y="24" text-anchor="middle" fill="var(--accent)" font-size="11.5" font-weight="700" letter-spacing="0.04em">SOUTH SKY (-S)</text>
      ${gridSvg}
      ${linksSvg}
      ${nodesSvg}
    </svg>
  `;
}

// Interactive 6-Month Outer-Planet Chapter Timeline ([-30d, +150d])
export function renderTransitTimelineSVG(chapterArcs, { targetDateIso, centerDate }) {
  const arcs = (chapterArcs || []).slice(0, 7);
  if (!arcs.length) {
    return `<div class="almanac-soft pad-card" style="font-size:0.84rem;color:var(--ink-muted);">No outer-planet exact crossings within this six-month window; inspect short-term daily transits below.</div>`;
  }

  const width = 720;
  const rowH = 38;
  const topPad = 36;
  const leftLabelW = 190;
  const rightPad = 24;
  const trackW = width - leftLabelW - rightPad;
  const height = topPad + arcs.length * rowH + 18;

  const startMs = centerDate.getTime() - 30 * 86400000;
  const totalMs = 180 * 86400000;
  const nowRatio = 30 / 180;
  const nowX = leftLabelW + nowRatio * trackW;

  // Month ticks across [-30d, +150d]
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let ticksSvg = "";
  const cursorD = new Date(startMs);
  cursorD.setDate(1);
  cursorD.setMonth(cursorD.getMonth() + 1);
  while (cursorD.getTime() < startMs + totalMs) {
    const ratio = (cursorD.getTime() - startMs) / totalMs;
    if (ratio >= 0.02 && ratio <= 0.98) {
      const tx = leftLabelW + ratio * trackW;
      const lbl = `${months[cursorD.getMonth()]} '${String(cursorD.getFullYear()).slice(-2)}`;
      ticksSvg += `
        <line x1="${tx.toFixed(1)}" y1="${topPad - 8}" x2="${tx.toFixed(1)}" y2="${height - 10}" stroke="var(--border)" stroke-width="1" />
        <text x="${tx.toFixed(1)}" y="19" text-anchor="middle" fill="var(--ink-muted)" font-size="10" font-weight="600">${lbl}</text>
      `;
    }
    cursorD.setMonth(cursorD.getMonth() + 1);
  }

  // Selected date marker
  ticksSvg += `
    <line x1="${nowX.toFixed(1)}" y1="${topPad - 10}" x2="${nowX.toFixed(1)}" y2="${height - 8}" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="3,3" />
    <text x="${nowX.toFixed(1)}" y="${topPad - 13}" text-anchor="middle" fill="var(--accent)" font-size="9.5" font-weight="700">${escAttr(targetDateIso)}</text>
  `;

  let rowsSvg = "";
  arcs.forEach((arc, i) => {
    const cy = topPad + i * rowH + rowH / 2;
    const x1 = leftLabelW + Math.max(0, Math.min(1, arc.startRatio)) * trackW;
    const x2 = leftLabelW + Math.max(arc.startRatio + 0.02, Math.min(1, arc.endRatio)) * trackW;
    const barCol = arc.aspectType === "Trine" || arc.aspectType === "Sextile"
      ? "var(--aspect-trine)"
      : arc.aspectType === "Square" || arc.aspectType === "Opposition"
        ? "var(--aspect-opp)"
        : "var(--accent)";

    const shortN = arc.nName.replace(/\s*\([^)]*\)/g, "");
    const rowLabel = `${arc.tName} ${arc.aspectType.slice(0, 3)}. ${shortN}`;

    let peaksSvg = "";
    for (const pk of arc.peaks || []) {
      const px = leftLabelW + pk.ratio * trackW;
      peaksSvg += `
        <g class="wheel-node" data-action="jump-transit-date" data-date="${escAttr(pk.dateIso)}"
          data-tip-title="${escAttr(`${arc.tName} ${arc.aspectType} ${shortN}`)}"
          data-tip-meaning="${escAttr(`${pk.kind} on ${pk.dateIso}`)}"
          data-tip-hint="Click to jump Transits to ${escAttr(pk.dateIso)}">
          <circle cx="${px.toFixed(1)}" cy="${cy.toFixed(1)}" r="12" fill="transparent" />
          <polygon points="${px.toFixed(1)},${(cy - 6).toFixed(1)} ${(px + 6).toFixed(1)},${cy.toFixed(1)} ${px.toFixed(1)},${(cy + 6).toFixed(1)} ${(px - 6).toFixed(1)},${cy.toFixed(1)}"
            fill="var(--surface)" stroke="${barCol}" stroke-width="2" />
        </g>
      `;
    }

    rowsSvg += `
      <g>
        <text x="14" y="${cy.toFixed(1)}" dominant-baseline="central" fill="var(--ink)" font-size="11" font-weight="600">${escAttr(rowLabel)}</text>
        <line x1="${leftLabelW}" y1="${cy.toFixed(1)}" x2="${width - rightPad}" y2="${cy.toFixed(1)}" stroke="var(--border)" stroke-width="1" />
        <rect x="${x1.toFixed(1)}" y="${(cy - 4.5).toFixed(1)}" width="${Math.max(8, x2 - x1).toFixed(1)}" height="9" rx="4.5"
          fill="${barCol}" fill-opacity="0.34" stroke="${barCol}" stroke-width="1" />
        ${peaksSvg}
      </g>
    `;
  });

  return `
    <svg viewBox="0 0 ${width} ${height}" class="timeline-svg" role="img" aria-label="Six-Month Outer-Planet Transit Timeline">
      <rect x="0" y="0" width="${width}" height="${height}" rx="20" fill="var(--surface-solid)" fill-opacity="0.68" stroke="var(--border)" stroke-opacity="0.55" />
      ${ticksSvg}
      ${rowsSvg}
    </svg>
  `;
}

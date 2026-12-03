import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";

import { computeBodies, resolveBirthUtc } from "../src/ephemeris.js";
import { computeAnglesAndHouses, ordinalHouse } from "../src/houses.js";
import { computeNatalAspects, computeSynastryPairs, detectSignaturePatterns } from "../src/patterns.js";
import { matchBestCity, searchCities } from "../src/cities-search.js";
import { applyBaselineSynthesis } from "../src/fallback-synthesis.js";
import { decodeShareFragment, encodeShareFragment, interpolateNames } from "../src/api.js";

const rootDir = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const Astronomy = require("../vendor/astronomy.browser.min.js");

const chironTable = JSON.parse(fs.readFileSync(path.join(rootDir, "data/chiron_1920_2040.json"), "utf8"));
const citiesJson = JSON.parse(fs.readFileSync(path.join(rootDir, "data/cities.json"), "utf8"));
const samples = JSON.parse(fs.readFileSync(path.join(rootDir, "data/samples.json"), "utf8"));

test("Ephemeris precession-of-date, Placidus houses, and Chiron match reference charts across timezones", () => {
  const s = samples.sagan;
  const resolved = resolveBirthUtc(s);
  const bodies = computeBodies(Astronomy, resolved.utcDate, chironTable);
  assert.equal(bodies.sun.signName, "Scorpio");
  assert.ok(Math.abs(bodies.sun.lon - 226.83) < 0.08);
  assert.equal(bodies.moon.signName, "Sagittarius");
  assert.equal(bodies.chiron.signName, "Gemini");
  assert.equal(bodies.chiron.rx, true);

  const houses = computeAnglesAndHouses(Astronomy, resolved.utcDate, {
    latDeg: s.lat,
    lonEastDeg: s.lon,
    houseSystem: "placidus",
    timeUnknown: false,
    bodies
  });
  assert.equal(houses.ascItem.signName, "Taurus");
  assert.equal(houses.mcItem.signName, "Aquarius");

  // Verify morning spring chart in Daylight Saving Time resolves Leo Rising & 10th-house Sun (never Capricorn)
  const cdt = resolveBirthUtc({
    dateStr: "2000-05-25",
    timeStr: "10:15",
    timeUnknown: false,
    ianaTz: "America/Chicago",
    manualOffsetMinutes: null
  });
  assert.equal(cdt.offsetMinutes, -300);
  const cdtBodies = computeBodies(Astronomy, cdt.utcDate, chironTable);
  const cdtHouses = computeAnglesAndHouses(Astronomy, cdt.utcDate, {
    latDeg: 41.85,
    lonEastDeg: -87.65,
    houseSystem: "placidus",
    timeUnknown: false,
    bodies: cdtBodies
  });
  assert.equal(cdtBodies.sun.signName, "Gemini");
  assert.equal(cdtBodies.sun.house, 11);
  assert.equal(cdtHouses.ascItem.signName, "Leo");
  assert.equal(ordinalHouse(1), "1st House");
  assert.equal(ordinalHouse(2), "2nd House");
  assert.equal(ordinalHouse(3), "3rd House");

  // Verify Arctic Circle Eastern Ascendant quadrant invariant (70N at 2000-03-20 06:00 UTC -> ~0 Aries East, never 180 Libra)
  const arcticUtc = new Date("2000-03-20T06:00:00Z");
  const arcticBodies = computeBodies(Astronomy, arcticUtc, chironTable);
  const arcticHouses = computeAnglesAndHouses(Astronomy, arcticUtc, {
    latDeg: 70.0,
    lonEastDeg: 0.0,
    houseSystem: "placidus",
    timeUnknown: false,
    bodies: arcticBodies
  });
  assert.ok(arcticHouses.ascDeg < 15 || arcticHouses.ascDeg > 345);
});

test("City auto-matcher resolves typed city + state/country and rejects cross-country false positives", () => {
  const cities = citiesJson.cities;
  const c1 = matchBestCity("Chicago, Illinois", cities);
  assert.ok(c1);
  assert.equal(c1.name, "Chicago");
  assert.equal(c1.region, "IL");
  assert.equal(c1.tz, "America/Chicago");

  const c2 = matchBestCity("Austin TX", cities);
  assert.ok(c2);
  assert.equal(c2.name, "Austin");
  assert.equal(c2.region, "TX");

  const c3 = searchCities("London, UK", cities, 3);
  assert.ok(c3.length >= 1);
  assert.equal(c3[0].cc, "GB");

  // ISO country vs US state collision: "London, CA" must match London, Canada (never GB)
  const c4 = matchBestCity("London, CA", cities);
  assert.ok(c4);
  assert.equal(c4.cc, "CA");

  // Small town not in 4,500-city index ("Paris, TX") must NOT snap to Paris, France
  const badParis = matchBestCity("Paris, TX", cities);
  assert.ok(!badParis || badParis.cc === "US");
});

test("Polar fallback, unknown birth time Solar mode, Solo & Couple synthesis, and #v1= share codec", () => {
  const polarUtc = new Date("2001-06-15T14:00:00Z");
  const bodies = computeBodies(Astronomy, polarUtc, chironTable);
  const polar = computeAnglesAndHouses(Astronomy, polarUtc, {
    latDeg: 70.0,
    lonEastDeg: 20.0,
    houseSystem: "placidus",
    timeUnknown: false,
    bodies
  });
  assert.equal(polar.effectiveHouseSystem, "whole-sign");

  const solar = computeAnglesAndHouses(Astronomy, polarUtc, {
    latDeg: 0,
    lonEastDeg: 0,
    houseSystem: "placidus",
    timeUnknown: true,
    bodies
  });
  assert.equal(solar.effectiveHouseSystem, "solar-whole-sign");

  const aspects = computeNatalAspects(bodies);
  const patterns = detectSignaturePatterns(bodies, solar.houses, aspects);
  assert.equal(patterns.length, 3);

  const pA = {
    id: "a",
    name: "Alex",
    timeUnknown: false,
    effectiveHouseSystem: polar.effectiveHouseSystem,
    mbti: "ENTP",
    ennCore: 5,
    ennWing: "5w6",
    instinct: "sp/so",
    items: { ...bodies, asc: polar.ascItem, mc: polar.mcItem },
    houses: polar.houses,
    aspects,
    patterns,
    wiringCards: []
  };
  applyBaselineSynthesis(pA, null, null);
  assert.ok(pA.wiringCards.length >= 5);
  assert.equal(pA.items.sun.partnerMirror, "");

  const pB = JSON.parse(JSON.stringify(pA));
  pB.id = "b";
  pB.name = "Sam";
  const syn = computeSynastryPairs(pA, pB);
  applyBaselineSynthesis(pA, pB, syn);
  applyBaselineSynthesis(pB, pA, null);
  assert.ok(pA.items.sun.partnerMirror.includes("{{PERSON_B}}"));
  assert.ok(pB.items.sun.partnerMirror.includes("{{PERSON_A}}"));
  assert.ok(interpolateNames(pA.items.sun.partnerMirror, "Alex", "Sam").includes("Sam"));
  assert.ok(interpolateNames(pB.items.sun.partnerMirror, "Alex", "Sam").includes("Alex"));

  const hash = encodeShareFragment("couple", { ...samples.sagan, isSample: false, label: "Alex" }, { ...samples.leguin, isSample: false, label: "Sam" });
  const decoded = decodeShareFragment(hash);
  assert.equal(decoded.mode, "couple");
  assert.equal(decoded.inputA.label, "Alex");
  assert.equal(decoded.inputB.label, "Sam");
  assert.equal(decoded.inputA.houseSystem, "placidus");
});

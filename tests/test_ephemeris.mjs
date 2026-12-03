import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";

import { computeBodies, resolveBirthUtc } from "../src/ephemeris.js";
import { computeAnglesAndHouses } from "../src/houses.js";
import { computeNatalAspects, computeSynastryPairs, detectSignaturePatterns } from "../src/patterns.js";
import { applyBaselineSynthesis } from "../src/fallback-synthesis.js";
import { decodeShareFragment, encodeShareFragment } from "../src/api.js";

const rootDir = path.resolve(import.meta.dirname, "..");
const astroCode = fs.readFileSync(path.join(rootDir, "vendor/astronomy.browser.min.js"), "utf8");
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(`${astroCode}\nwindow.Astronomy = Astronomy;`, sandbox);
const Astronomy = sandbox.window.Astronomy;

const chironTable = JSON.parse(fs.readFileSync(path.join(rootDir, "data/chiron_1920_2040.json"), "utf8"));
const samples = JSON.parse(fs.readFileSync(path.join(rootDir, "data/samples.json"), "utf8"));

test("Ephemeris precession-of-date and Chiron interpolation match Sagan 1934 reference", () => {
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
    houseSystem: "whole-sign",
    timeUnknown: true,
    bodies
  });
  assert.equal(solar.effectiveHouseSystem, "solar-whole-sign");

  const aspects = computeNatalAspects(bodies);
  const patterns = detectSignaturePatterns(bodies, solar.houses, aspects);
  assert.equal(patterns.length, 3);

  const pA = {
    id: "a",
    name: "Sample A",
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
  pB.name = "Sample B";
  const syn = computeSynastryPairs(pA, pB);
  applyBaselineSynthesis(pA, pB, syn);
  assert.ok(pA.items.sun.partnerMirror.length > 10);

  const hash = encodeShareFragment("couple", samples.sagan, samples.leguin);
  const decoded = decodeShareFragment(hash);
  assert.equal(decoded.mode, "couple");
  assert.equal(decoded.inputA.mbti, "ENTP");
  assert.equal(decoded.inputB.mbti, "INFP");
});

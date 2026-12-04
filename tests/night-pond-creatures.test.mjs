import test from "node:test";
import assert from "node:assert/strict";
import { createFireflyHive } from "../src/nightPondFireflies.js";
import {
  createFishSchool,
  createFrogTimer,
  pondEllipseDistance,
  stepFishSchool,
  stepFrogTimer,
} from "../src/nightPondCreatures.js";

const STEP = 1 / 60;

test("fish stay inside the pond over a long swim", () => {
  const school = createFishSchool();
  for (let frame = 0; frame < 60 * 120; frame += 1) {
    stepFishSchool(school, STEP, null);
    school.forEach((fish) => assert.ok(pondEllipseDistance(fish.x, fish.z) <= 0.9 + 1e-6));
  }
});

test("fish rise to a hive over the water and leave a ripple", () => {
  const school = createFishSchool();
  const hive = createFireflyHive();
  hive.recruitedCount = 8;
  hive.centroid = { x: school[0].x + 1, y: -0.4, z: school[0].z };
  let ripples = 0;
  for (let frame = 0; frame < 60 * 20 && ripples === 0; frame += 1) {
    ripples += stepFishSchool(school, STEP, hive).length;
  }
  assert.ok(ripples >= 1);
});

test("the frog blinks and croaks within a few seconds", () => {
  const timer = createFrogTimer();
  let blinked = false;
  let croaked = false;
  for (let frame = 0; frame < 60 * 15; frame += 1) {
    stepFrogTimer(timer, STEP);
    blinked ||= timer.blink > 0.5;
    croaked ||= timer.puff > 0.5;
  }
  assert.ok(blinked);
  assert.ok(croaked);
});

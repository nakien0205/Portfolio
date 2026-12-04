import test from "node:test";
import assert from "node:assert/strict";
import {
  FIREFLY_HIVE,
  NIGHT_POND,
  createFireflyHive,
  stepFireflyHive,
} from "../src/nightPondFireflies.js";

const HOVER_Y = NIGHT_POND.waterY + NIGHT_POND.cursorHoverHeight;
const STEP = 1 / 60;

function distance(fly, point) {
  return Math.hypot(fly.x - point.x, fly.y - point.y, fly.z - point.z);
}

test("only fireflies inside the gathering circle join the hive", () => {
  const hive = createFireflyHive();
  const cursor = { active: true, x: hive.flies[0].x, y: hive.flies[0].y, z: hive.flies[0].z };
  const insideBefore = hive.flies.filter((fly) => {
    const dy = (fly.y - cursor.y) * 0.6;
    return Math.hypot(fly.x - cursor.x, dy, fly.z - cursor.z) < FIREFLY_HIVE.recruitRadius;
  }).length;

  stepFireflyHive(hive, STEP, cursor);

  assert.ok(insideBefore >= 1);
  assert.equal(hive.recruitedCount, insideBefore);
  assert.ok(hive.recruitedCount < FIREFLY_HIVE.count);
});

test("hive movement is gradual: no firefly jumps further than its speed limit", () => {
  const hive = createFireflyHive();
  const start = hive.flies[0];
  let cursor = { active: true, x: start.x, y: HOVER_Y, z: start.z };
  stepFireflyHive(hive, STEP, cursor);

  // Flick the cursor far away instantly.
  cursor = { active: true, x: start.x + 4, y: HOVER_Y, z: start.z };
  const maxStep = FIREFLY_HIVE.followMaxSpeed * STEP + 1e-6;
  for (let frame = 0; frame < 120; frame += 1) {
    const before = hive.flies.map((fly) => ({ x: fly.x, y: fly.y, z: fly.z }));
    stepFireflyHive(hive, STEP, cursor);
    hive.flies.forEach((fly, index) => {
      assert.ok(distance(fly, before[index]) <= maxStep);
    });
  }
});

test("recruits trail behind the cursor and gather around it once it rests", () => {
  const hive = createFireflyHive();
  const start = hive.flies[0];
  const cursor = { active: true, x: start.x, y: HOVER_Y, z: start.z };
  stepFireflyHive(hive, STEP, cursor);
  const recruits = hive.flies.filter((fly) => fly.recruited);

  // Move steadily, then check the hive lags behind rather than sitting on the cursor.
  for (let frame = 0; frame < 30; frame += 1) {
    cursor.x += 0.015;
    stepFireflyHive(hive, STEP, cursor);
  }
  assert.ok(recruits.length >= 1);
  assert.ok(hive.recruitedCount >= 1);
  assert.ok(hive.centroid.x < cursor.x);

  // Rest for 4 seconds: recruits settle in a loose cloud near the cursor.
  for (let frame = 0; frame < 240; frame += 1) {
    stepFireflyHive(hive, STEP, cursor);
  }
  const stillFollowing = hive.flies.filter((fly) => fly.recruited);
  assert.ok(stillFollowing.length >= 1);
  stillFollowing.forEach((fly) => {
    assert.ok(distance(fly, cursor) < FIREFLY_HIVE.maxOrbitRadius + 0.35);
  });
});

test("recruits drift away in a staggered release after the pointer leaves", () => {
  const hive = createFireflyHive();
  const start = hive.flies[0];
  const cursor = { active: true, x: start.x, y: HOVER_Y, z: start.z };
  stepFireflyHive(hive, STEP, cursor);
  const count = hive.recruitedCount;

  stepFireflyHive(hive, STEP, { active: false });
  assert.equal(hive.recruitedCount, count);

  for (let frame = 0; frame < 150; frame += 1) {
    stepFireflyHive(hive, STEP, { active: false });
  }
  assert.equal(hive.recruitedCount, 0);
});

test("followers stop following once the cursor moves too fast to keep them in the circle", () => {
  const hive = createFireflyHive();
  const start = hive.flies[0];
  const cursor = { active: true, x: start.x, y: HOVER_Y, z: start.z };
  stepFireflyHive(hive, STEP, cursor);
  const followers = hive.flies.filter((fly) => fly.recruited);
  assert.ok(followers.length >= 1);

  // Jump far away faster than any firefly can fly, then hold still.
  cursor.x += 5;
  for (let frame = 0; frame < 60; frame += 1) {
    stepFireflyHive(hive, STEP, cursor);
  }
  followers.forEach((fly) => assert.equal(fly.recruited, false));

  // They give up where they are instead of flying on to the cursor.
  for (let frame = 0; frame < 120; frame += 1) {
    stepFireflyHive(hive, STEP, cursor);
  }
  followers.forEach((fly) => {
    assert.ok(distance(fly, cursor) > FIREFLY_HIVE.recruitRadius);
  });
});

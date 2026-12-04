import assert from "node:assert/strict";
import test from "node:test";

import {
  CAMERA_SHOT,
  JOURNEY_CAMERA,
  JOURNEY_TIMING,
  LAUNCH_DURATION,
  LETTERBOX_ASPECT,
  MAX_ALTITUDE,
  ROCKET_PHASE,
  ROCKET_HEIGHT,
  ROCKET_SHAPE,
  ROCKET_SITE,
  SIDEWAYS_AXES,
  SPACE_SET,
  SPACE_SUN_DIRECTION,
  VOYAGE_AXES,
  VOYAGE_LAST_STOP,
  VOYAGE_PLANETS,
  VOYAGE_SET,
  VOYAGE_STOP,
  FROG_RETURN,
  SUN_DIVE,
  canContinueVoyage,
  canDiveIntoSun,
  canLaunchRocket,
  canStartVoyage,
  canLookAtRocket,
  canReturnToPond,
  getBoosterSeparation,
  getCameraShot,
  getJourneyCameraPose,
  getLetterboxFov,
  getRocketAltitude,
  getSpaceAmount,
  getSpaceRocketPosition,
  getStageSeparation,
  getVoyageRocketHeading,
  getVoyageRocketPosition,
  getVoyageSunScale,
} from "../src/rocketJourney.js";
import { NIGHT_POND } from "../src/nightPondFireflies.js";
import { FROG_EYE } from "../src/nightPondCreatures.js";
import { VOYAGE_STOPS } from "../src/data/voyageStops.js";
import { evidenceIndex } from "../src/data/evidence.js";

test("each step of the journey has one gate, in order", () => {
  assert.equal(canLookAtRocket(ROCKET_PHASE.POND, true), true);
  assert.equal(canLookAtRocket(ROCKET_PHASE.POND, false), false);
  assert.equal(canLookAtRocket(ROCKET_PHASE.ROCKET_READY, true), false);

  assert.equal(canLaunchRocket(ROCKET_PHASE.ROCKET_READY), true);
  for (const phase of [
    ROCKET_PHASE.POND,
    ROCKET_PHASE.TO_ROCKET,
    ROCKET_PHASE.RETURNING,
    ROCKET_PHASE.LAUNCHING,
    ROCKET_PHASE.CRUISE,
    ROCKET_PHASE.VOYAGING,
    ROCKET_PHASE.AT_STOP,
  ]) {
    assert.equal(canLaunchRocket(phase), false, phase);
  }

  assert.equal(canReturnToPond(ROCKET_PHASE.POND), false);
  assert.equal(canReturnToPond(ROCKET_PHASE.TO_ROCKET), false);
  assert.equal(canReturnToPond(ROCKET_PHASE.RETURNING), false);
  assert.equal(canReturnToPond(ROCKET_PHASE.ROCKET_READY), true);
  assert.equal(canReturnToPond(ROCKET_PHASE.LAUNCHING), true);
  assert.equal(canReturnToPond(ROCKET_PHASE.CRUISE), true);
  assert.equal(canReturnToPond(ROCKET_PHASE.VOYAGING), true);
  assert.equal(canReturnToPond(ROCKET_PHASE.AT_STOP), true);

  // The flyby starts from the hold and moves on one stop per Next.
  for (const phase of Object.values(ROCKET_PHASE)) {
    assert.equal(canStartVoyage(phase), phase === ROCKET_PHASE.CRUISE, phase);
  }
  assert.equal(canContinueVoyage(ROCKET_PHASE.AT_STOP, VOYAGE_STOP.VENUS), true);
  assert.equal(canContinueVoyage(ROCKET_PHASE.AT_STOP, VOYAGE_STOP.MERCURY), true);
  assert.equal(canContinueVoyage(ROCKET_PHASE.AT_STOP, VOYAGE_STOP.SUN), false);
  assert.equal(canContinueVoyage(ROCKET_PHASE.AT_STOP, VOYAGE_STOP.HOLD), false);
  assert.equal(canContinueVoyage(ROCKET_PHASE.VOYAGING, VOYAGE_STOP.VENUS), false);
});

test("the launch site sits beyond the pond's far bank", () => {
  const farBank = NIGHT_POND.pondCenterZ - NIGHT_POND.pondRadiusZ;
  assert.ok(ROCKET_SITE.z < farBank - 5);
  assert.equal(ROCKET_SITE.groundY, NIGHT_POND.groundY);
});

test("the approach cranes from the pond view to the establishing shot and zooms in", () => {
  const start = getJourneyCameraPose({ toRocket: 0 });
  const end = getJourneyCameraPose({ toRocket: 1 });
  assert.equal(start.shot, CAMERA_SHOT.APPROACH);
  assert.deepEqual(start.position, [...JOURNEY_CAMERA.pond.position]);
  assert.deepEqual(start.target, [...JOURNEY_CAMERA.pond.target]);
  assert.ok(Math.abs(start.lens - JOURNEY_CAMERA.pond.lens) < 1e-9);
  for (let axis = 0; axis < 3; axis += 1) {
    assert.ok(Math.abs(end.position[axis] - JOURNEY_CAMERA.establishing.position[axis]) < 1e-9);
    assert.ok(Math.abs(end.target[axis] - JOURNEY_CAMERA.establishing.target[axis]) < 1e-9);
  }
  assert.ok(Math.abs(end.lens - JOURNEY_CAMERA.establishing.lens) < 1e-9);
  // Long lens: the establishing shot is far from the rocket and narrow.
  assert.ok(JOURNEY_CAMERA.establishing.position[2] - ROCKET_SITE.z > 18);
  assert.ok(end.lens < start.lens / 2);
});

test("broadcast cuts run pad, tracking, alongside, orbit, sideways, in order", () => {
  assert.equal(getCameraShot(0), CAMERA_SHOT.APPROACH);
  assert.equal(getCameraShot(0.01), CAMERA_SHOT.PAD);
  assert.equal(getCameraShot(JOURNEY_TIMING.padShotEnd - 0.01), CAMERA_SHOT.PAD);
  assert.equal(getCameraShot(JOURNEY_TIMING.padShotEnd), CAMERA_SHOT.TRACKING);
  assert.equal(getCameraShot(JOURNEY_TIMING.trackingShotEnd), CAMERA_SHOT.ALONGSIDE);
  assert.equal(getCameraShot(JOURNEY_TIMING.orbitShotStart - 0.01), CAMERA_SHOT.ALONGSIDE);
  assert.equal(getCameraShot(JOURNEY_TIMING.orbitShotStart), CAMERA_SHOT.ORBIT);
  assert.equal(getCameraShot(JOURNEY_TIMING.sidewaysShotStart), CAMERA_SHOT.SIDEWAYS);
  assert.equal(getCameraShot(LAUNCH_DURATION), CAMERA_SHOT.SIDEWAYS);
  // The rocket has left the pad before the cut away from the pad camera, and
  // the speed lines start on the cut to the alongside shot.
  assert.ok(JOURNEY_TIMING.padShotEnd > JOURNEY_TIMING.ignition + 0.8);
  assert.equal(JOURNEY_TIMING.speedLinesStart, JOURNEY_TIMING.trackingShotEnd);
  assert.ok(JOURNEY_TIMING.separationStart > JOURNEY_TIMING.trackingShotEnd);
});

test("the tracking telescope zooms in as the rocket climbs away", () => {
  const liftAt = (clock) => (clock - JOURNEY_TIMING.ignition) / JOURNEY_TIMING.lift;
  const early = getJourneyCameraPose({
    toRocket: 1,
    launchClock: JOURNEY_TIMING.padShotEnd,
    lift: liftAt(JOURNEY_TIMING.padShotEnd),
  });
  const late = getJourneyCameraPose({
    toRocket: 1,
    launchClock: JOURNEY_TIMING.trackingShotEnd - 0.01,
    lift: liftAt(JOURNEY_TIMING.trackingShotEnd - 0.01),
  });
  assert.equal(early.shot, CAMERA_SHOT.TRACKING);
  assert.deepEqual(early.position, late.position);
  assert.ok(late.target[1] > early.target[1]);
  assert.ok(late.lens < early.lens);
});

test("the climb accelerates and the alongside camera flies level with the rocket", () => {
  assert.equal(getRocketAltitude(0), 0);
  assert.equal(getRocketAltitude(1), MAX_ALTITUDE);
  const early = getRocketAltitude(0.25) - getRocketAltitude(0);
  const late = getRocketAltitude(1) - getRocketAltitude(0.75);
  assert.ok(late > early * 4);

  const cruise = getJourneyCameraPose({
    toRocket: 1,
    lift: 1,
    launchClock: JOURNEY_TIMING.orbitShotStart - 0.01,
  });
  assert.equal(cruise.shot, CAMERA_SHOT.ALONGSIDE);
  assert.ok(Math.abs(cruise.position[1] - cruise.target[1]) < 0.2);
  assert.ok(Math.hypot(cruise.position[0] - cruise.target[0], cruise.position[2] - cruise.target[2]) > 8);
  assert.equal(getSpaceAmount(0), 0);
  assert.equal(getSpaceAmount(MAX_ALTITUDE), 1);
});

test("letterboxed lenses keep their framing inside the bars", () => {
  assert.ok(Math.abs(getLetterboxFov(30, 1.6, 0) - 30) < 1e-9);
  // Bars in on a 16:10 screen: the canvas lens widens so the band shows 30.
  const widened = getLetterboxFov(30, 1.6, 1);
  const band = 1.6 / LETTERBOX_ASPECT;
  const shown = (2 * Math.atan(Math.tan((widened * Math.PI) / 360) * band) * 180) / Math.PI;
  assert.ok(widened > 30);
  assert.ok(Math.abs(shown - 30) < 1e-9);
  // A screen already wider than 2.39:1 gets no bars and no change.
  assert.ok(Math.abs(getLetterboxFov(30, 2.6, 1) - 30) < 1e-9);
});

test("side boosters separate outward and fall away, without snapping", () => {
  const attached = getBoosterSeparation(0);
  const midway = getBoosterSeparation(0.5);
  const gone = getBoosterSeparation(1);
  assert.ok(Object.is(attached.y + 0, 0));
  assert.equal(attached.tilt, 0);
  assert.ok(midway.x > attached.x && gone.x > midway.x);
  assert.ok(midway.y < 0 && gone.y < midway.y);
  assert.ok(gone.tilt > midway.tilt);
});

test("the boosters separate high up and the climb ends before the orbit cut", () => {
  const liftAt = (clock) => (clock - JOURNEY_TIMING.ignition) / JOURNEY_TIMING.lift;
  // Separation starts with the sky nearly black (real: about 60-70 km up).
  assert.ok(getSpaceAmount(getRocketAltitude(liftAt(JOURNEY_TIMING.separationStart))) > 0.9);
  assert.ok(JOURNEY_TIMING.ignition + JOURNEY_TIMING.lift <= JOURNEY_TIMING.orbitShotStart);
  assert.ok(
    JOURNEY_TIMING.separationStart + JOURNEY_TIMING.separation <= JOURNEY_TIMING.orbitShotStart,
  );
  // The bars stay through the orbit shot and leave during the sideways shot.
  assert.ok(JOURNEY_TIMING.barsOutDelay > 0);
  assert.ok(
    JOURNEY_TIMING.sidewaysShotStart + JOURNEY_TIMING.barsOutDelay + JOURNEY_TIMING.barsOut <=
      LAUNCH_DURATION,
  );
  assert.equal(LAUNCH_DURATION, JOURNEY_TIMING.sidewaysShotStart + JOURNEY_TIMING.hold);
  assert.ok(LAUNCH_DURATION <= 20);
});

test("the space shots put the sun in the sketched corners", () => {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const orbit = getJourneyCameraPose({ lift: 1, launchClock: JOURNEY_TIMING.orbitShotStart });
  assert.equal(orbit.shot, CAMERA_SHOT.ORBIT);
  assert.equal(orbit.openGate, false);
  // Orbit camera looks down -z: the sun is up and to the right, ahead.
  assert.ok(SPACE_SUN_DIRECTION[0] > 0 && SPACE_SUN_DIRECTION[1] > 0 && SPACE_SUN_DIRECTION[2] < 0);

  const { right, up, forward } = SIDEWAYS_AXES;
  for (const [a, b] of [[right, up], [up, forward], [forward, right]]) {
    assert.ok(Math.abs(dot(a, b)) < 1e-9);
  }
  // Sideways: the sun is up and to the left, ahead; the rocket flies left
  // and slightly up.
  assert.ok(dot(SPACE_SUN_DIRECTION, right) < 0);
  assert.ok(dot(SPACE_SUN_DIRECTION, up) > 0);
  assert.ok(dot(SPACE_SUN_DIRECTION, forward) > 0);
  assert.ok(dot(SPACE_SET.rocketDirection, right) < -0.9);
  assert.ok(dot(SPACE_SET.rocketDirection, up) > 0);

  const sideways = getJourneyCameraPose({ lift: 1, launchClock: LAUNCH_DURATION });
  assert.equal(sideways.shot, CAMERA_SHOT.SIDEWAYS);
  assert.equal(sideways.openGate, true);
  assert.deepEqual(sideways.up, [...up]);
});

test("the sideways camera flies with the rocket and lets it settle", () => {
  const offset = (clock) => {
    const pose = getJourneyCameraPose({ lift: 1, launchClock: clock });
    const rocket = getSpaceRocketPosition(clock);
    return [0, 1, 2].map((axis) => rocket[axis] - pose.position[axis]);
  };
  const start = offset(JOURNEY_TIMING.sidewaysShotStart);
  const settled = offset(JOURNEY_TIMING.sidewaysShotStart + JOURNEY_TIMING.sidewaysSettle);
  const later = offset(LAUNCH_DURATION);
  const along = (v) => v[0] * SIDEWAYS_AXES.right[0] + v[1] * SIDEWAYS_AXES.right[1] + v[2] * SIDEWAYS_AXES.right[2];
  // Enters from the right, settles right of centre, then holds.
  assert.ok(along(start) > along(settled));
  assert.ok(along(settled) > 0);
  later.forEach((value, axis) => assert.ok(Math.abs(value - settled[axis]) < 1e-9));
});

test("the Earth's edge stays inside the star sphere so stars never show through it", () => {
  const orbit = getJourneyCameraPose({ lift: 1, launchClock: JOURNEY_TIMING.orbitShotStart });
  const centre = SPACE_SET.origin.map((value, axis) => value + SPACE_SET.earthCentre[axis]);
  const distance = Math.hypot(...centre.map((value, axis) => value - orbit.position[axis]));
  const toEdge = Math.sqrt(distance ** 2 - SPACE_SET.earthRadius ** 2);
  assert.ok(toEdge < 55);
});

test("the first stage separates in the alongside shot, after the boosters", () => {
  const T = JOURNEY_TIMING;
  // Boosters gone, then core cutoff, separation, second-stage ignition, cut.
  assert.ok(T.separationStart + T.separation <= T.coreCutoff);
  assert.ok(T.coreCutoff + 0.2 <= T.stageSeparation);
  assert.ok(T.stageSeparation < T.secondStageIgnition);
  assert.ok(T.secondStageIgnition + 0.5 <= T.orbitShotStart);
  assert.equal(getCameraShot(T.stageSeparation), CAMERA_SHOT.ALONGSIDE);

  const before = getStageSeparation(T.coreCutoff - 0.01);
  assert.equal(before.coreThrust, 1);
  assert.equal(before.drop, 0);
  assert.equal(before.secondStageThrust, 0);
  const coasting = getStageSeparation(T.stageSeparation - 0.01);
  assert.equal(coasting.coreThrust, 0);
  assert.equal(coasting.separated, false);
  const atCut = getStageSeparation(T.orbitShotStart);
  assert.equal(atCut.secondStageThrust, 1);
  assert.equal(atCut.frame, 1);

  // By the cut, the spent first stage has fallen out of the bottom of the
  // letterboxed frame (its top was at the base of the second stage).
  const pose = getJourneyCameraPose({ lift: 1, launchClock: T.orbitShotStart - 0.01 });
  const halfBand = JOURNEY_CAMERA.alongside.distance * Math.tan((pose.lens * Math.PI) / 360);
  const stackBase = pose.target[1] - 0.1 - JOURNEY_CAMERA.alongside.upperStageRise - ROCKET_HEIGHT / 2;
  const firstStageTop =
    stackBase +
    ROCKET_SHAPE.firstStageHeight +
    ROCKET_SHAPE.interstageHeight +
    getStageSeparation(T.orbitShotStart - 0.01).drop;
  assert.ok(firstStageTop < pose.target[1] - halfBand);
});

const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub3 = (a, b) => [0, 1, 2].map((axis) => a[axis] - b[axis]);

test("the flyby leaves the sideways hold without a jump", () => {
  const hold = getJourneyCameraPose({ lift: 1, launchClock: LAUNCH_DURATION });
  const start = getJourneyCameraPose({ lift: 1, launchClock: LAUNCH_DURATION, voyage: 1e-9 });
  assert.equal(start.shot, CAMERA_SHOT.VOYAGE);
  assert.equal(getCameraShot(LAUNCH_DURATION, 0), CAMERA_SHOT.SIDEWAYS);
  for (let axis = 0; axis < 3; axis += 1) {
    assert.ok(Math.abs(start.position[axis] - hold.position[axis]) < 1e-6);
    assert.ok(Math.abs(start.target[axis] - hold.target[axis]) < 1e-6);
  }
  assert.equal(start.lens, hold.lens);
  assert.equal(start.openGate, true);
  assert.deepEqual(getVoyageRocketPosition(0), getSpaceRocketPosition(LAUNCH_DURATION));
});

test("Venus comes before Mercury on the way to the sun, each framed left of the panel", () => {
  assert.deepEqual(VOYAGE_PLANETS.map((planet) => planet.id), ["venus", "mercury"]);
  const [venus, mercury] = VOYAGE_PLANETS;
  assert.ok(dot3(sub3(mercury.centre, venus.centre), SPACE_SUN_DIRECTION) > 0);
  assert.ok(venus.radius > mercury.radius);
  for (const planet of VOYAGE_PLANETS) {
    const pose = getJourneyCameraPose({ lift: 1, launchClock: LAUNCH_DURATION, voyage: planet.stop });
    const toPlanet = sub3(planet.centre, pose.position);
    const distance = Math.hypot(...toPlanet);
    // Inside the star sphere (radius 60), so stars never draw over it.
    assert.ok(distance - planet.radius < VOYAGE_SET.visibleDistance);
    assert.ok(distance + planet.radius < 60, planet.id);
    // Left half of the picture; the panel takes the right.
    assert.ok(planet.x < 0 && planet.x + planet.radius / (planet.distance * SIDEWAYS_AXES.horizontal) < 0.15);
    // The rocket parks left of the panel too.
    assert.ok(VOYAGE_SET.stop.x < 0.15 && VOYAGE_SET.finalStop.x < 0.15);
  }
});

test("the planets are lit from the left and the sun comes into frame only at the last stop", () => {
  const { flyby, final } = VOYAGE_AXES;
  // Flyby: the sun is off-frame to the left and a little behind the camera,
  // so the planets are more than half lit.
  assert.ok(dot3(SPACE_SUN_DIRECTION, flyby.right) < -0.8);
  assert.ok(dot3(SPACE_SUN_DIRECTION, flyby.forward) < 0);
  // Last stop: the sun is ahead, left of centre.
  assert.ok(dot3(SPACE_SUN_DIRECTION, final.forward) > 0.9);
  assert.ok(dot3(SPACE_SUN_DIRECTION, final.right) < 0);
  // It grows only on the last leg.
  assert.equal(getVoyageSunScale(0), 1);
  assert.equal(getVoyageSunScale(VOYAGE_STOP.MERCURY), 1);
  assert.equal(getVoyageSunScale(VOYAGE_LAST_STOP), VOYAGE_SET.sunGrowth);
});

test("on the last leg the sun rises into frame early and the rocket turns side-on toward it", () => {
  // Sun position in the full picture (-1..1) for a camera pose.
  const sunOnScreen = (voyage) => {
    const pose = getJourneyCameraPose({ lift: 1, launchClock: LAUNCH_DURATION, voyage });
    const forward = sub3(pose.target, pose.position);
    const length = Math.hypot(...forward);
    const f = forward.map((value) => value / length);
    const up = pose.up;
    const right = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]];
    const depth = dot3(SPACE_SUN_DIRECTION, f);
    return [
      dot3(SPACE_SUN_DIRECTION, right) / depth / SIDEWAYS_AXES.horizontal,
      dot3(SPACE_SUN_DIRECTION, up) / depth / SIDEWAYS_AXES.vertical,
      depth,
    ];
  };
  const halfway = sunOnScreen(2.55);
  assert.ok(halfway[2] > 0 && Math.abs(halfway[0]) < 1 && Math.abs(halfway[1]) < 1);
  const end = sunOnScreen(VOYAGE_LAST_STOP);
  assert.ok(Math.abs(end[0] - VOYAGE_SET.finalSun[0]) < 1e-6);
  assert.ok(Math.abs(end[1] - VOYAGE_SET.finalSun[1]) < 1e-6);

  const { final } = VOYAGE_AXES;
  const heading = getVoyageRocketHeading(VOYAGE_LAST_STOP);
  assert.ok(Math.abs(dot3(heading, final.forward)) < 0.5);
  assert.ok(dot3(heading, final.right) < 0 && dot3(heading, final.up) > 0);
  // The flyby legs still point at the sun.
  const atVenus = getVoyageRocketHeading(VOYAGE_STOP.VENUS);
  assert.ok(dot3(atVenus, SPACE_SUN_DIRECTION) > 0.999);
});

test("the stops show Alecto, a placeholder, then the CV and contact links", () => {
  assert.deepEqual(VOYAGE_STOPS.map((entry) => entry.stop), [1, 2, 3]);
  const [venus, mercury, sun] = VOYAGE_STOPS;
  const alecto = evidenceIndex.records.find((record) => record.id === "alecto");
  assert.equal(venus.planet, "Venus");
  assert.equal(venus.title, alecto.title);
  assert.equal(venus.body, alecto.contribution);
  assert.equal(venus.evidenceHash, `#${alecto.anchor}`);
  assert.equal(mercury.planet, "Mercury");
  assert.equal(mercury.kind, "placeholder");
  assert.equal(sun.kind, "contact");
  assert.deepEqual(sun.links.map((link) => link.id), ["cv", "github", "email"]);
});

// Pass 10: into the sun, out of the frog's eye.
const unitTo = (from, to) => {
  const d = to.map((value, axis) => value - from[axis]);
  const length = Math.hypot(...d);
  return d.map((value) => value / length);
};

test("only the sun stop can dive into the sun, and Escape still works mid-dive", () => {
  assert.equal(canDiveIntoSun(ROCKET_PHASE.AT_STOP, VOYAGE_LAST_STOP), true);
  assert.equal(canDiveIntoSun(ROCKET_PHASE.AT_STOP, VOYAGE_STOP.VENUS), false);
  assert.equal(canDiveIntoSun(ROCKET_PHASE.VOYAGING, VOYAGE_LAST_STOP), false);
  assert.equal(canDiveIntoSun(ROCKET_PHASE.SUN_DIVE, VOYAGE_LAST_STOP), false);
  assert.equal(canReturnToPond(ROCKET_PHASE.SUN_DIVE), true);
  assert.equal(canReturnToPond(ROCKET_PHASE.FROG_RETURN), false);
});

test("the dive starts without a jump and ends with the sun centred and filling the frame", () => {
  const before = getJourneyCameraPose({ launchClock: LAUNCH_DURATION, voyage: VOYAGE_LAST_STOP });
  const start = getJourneyCameraPose({
    launchClock: LAUNCH_DURATION,
    voyage: VOYAGE_LAST_STOP,
    dive: 1e-9,
  });
  assert.ok(Math.hypot(...before.position.map((v, i) => v - start.position[i])) < 1e-6);
  assert.ok(dot3(unitTo(before.position, before.target), unitTo(start.position, start.target)) > 0.999999);

  const end = getJourneyCameraPose({ launchClock: LAUNCH_DURATION, voyage: VOYAGE_LAST_STOP, dive: 1 });
  assert.ok(Math.hypot(...before.position.map((v, i) => v - end.position[i])) < 1e-6);
  assert.ok(dot3(unitTo(end.position, end.target), SPACE_SUN_DIRECTION) > 0.9999);
  // The sun disc (radius 1.1 at distance 50.5) ends wider than the frame's corners.
  const discRadius = 1.1 * getVoyageSunScale(VOYAGE_LAST_STOP, 1);
  const halfDiagonal = Math.atan(Math.tan(((end.lens ?? 30) * Math.PI) / 360) * Math.hypot(1, 16 / 9));
  assert.ok(Math.atan(discRadius / 50.5) > halfDiagonal);

  // The rocket races nose-first past the sun disc.
  const rocketStart = getVoyageRocketPosition(VOYAGE_LAST_STOP, 0);
  const rocketEnd = getVoyageRocketPosition(VOYAGE_LAST_STOP, 1);
  assert.ok(dot3(unitTo(rocketStart, rocketEnd), SPACE_SUN_DIRECTION) > 0.9999);
  assert.ok(Math.hypot(...rocketEnd.map((v, i) => v - end.position[i])) > 50.5);
  assert.ok(dot3(getVoyageRocketHeading(VOYAGE_LAST_STOP, 1), SPACE_SUN_DIRECTION) > 0.9999);
  assert.ok(SUN_DIVE.fadeStart < SUN_DIVE.duration);
});

test("the frog return starts inside the pupil and ends exactly on the pond view", () => {
  const start = getJourneyCameraPose({ frogReturn: 1e-9 });
  assert.equal(getCameraShot(0, 0, 1e-9), CAMERA_SHOT.FROG);
  const gap = Math.hypot(...start.position.map((v, i) => v - FROG_EYE.pupil[i]));
  // The pupil's height fills the picture.
  assert.ok(Math.atan(FROG_EYE.pupilHalfHeight / gap) > ((start.lens ?? 30) * Math.PI) / 360);
  assert.ok(start.near < gap);
  assert.ok(dot3(unitTo(start.position, start.target), unitTo(start.position, FROG_EYE.pupil)) > 0.9999);

  const end = getJourneyCameraPose({ frogReturn: 1 });
  const { pond } = JOURNEY_CAMERA;
  end.position.forEach((value, axis) => assert.ok(Math.abs(value - pond.position[axis]) < 1e-9));
  end.target.forEach((value, axis) => assert.ok(Math.abs(value - pond.target[axis]) < 1e-9));
  assert.equal(end.near, 0.1);
});

test("the frog faces the camera side and croaks while the camera holds on it", () => {
  // The pond camera looks from +z, so the frog's eye must face it.
  const toCamera = unitTo(FROG_EYE.pupil, JOURNEY_CAMERA.pond.position);
  assert.ok(dot3(FROG_EYE.outward, toCamera) > 0);
  assert.ok(FROG_RETURN.croakAt > FROG_RETURN.pullEnd && FROG_RETURN.croakAt < FROG_RETURN.holdEnd);
  // The whole return fits in a short beat after the dive.
  assert.ok(
    SUN_DIVE.fadeStart + SUN_DIVE.fade + SUN_DIVE.blackHold + FROG_RETURN.duration < 12,
  );
});

test("the upper stage climbs out of the top of the alongside frame before the cut", () => {
  const T = JOURNEY_TIMING;
  const { alongside } = JOURNEY_CAMERA;
  const stageBaseAboveFrame = (clock) => {
    const pose = getJourneyCameraPose({ lift: 1, launchClock: clock });
    const halfBand = alongside.distance * Math.tan((pose.lens * Math.PI) / 360);
    const stage = getStageSeparation(clock);
    const centre = pose.target[1] - 0.1 - alongside.upperStageRise * stage.frame;
    const base =
      centre - ROCKET_HEIGHT / 2 + ROCKET_SHAPE.firstStageHeight + ROCKET_SHAPE.interstageHeight + stage.climb;
    return base - (pose.target[1] + halfBand);
  };
  // Still in frame when its engine lights; it only moves once lit.
  assert.equal(getStageSeparation(T.secondStageIgnition).climb, 0);
  assert.ok(stageBaseAboveFrame(T.secondStageIgnition) < -2);
  // The camera has settled on it before it leaves.
  assert.equal(getStageSeparation(T.upperStageFramed).frame, 1);
  assert.ok(T.upperStageFramed < T.orbitShotStart);
  // Body and the bright part of the plume (about 1.3 units under the stage
  // base) are out of frame a moment before the cut.
  assert.ok(stageBaseAboveFrame(T.orbitShotStart - 0.2) > 1.3);
});

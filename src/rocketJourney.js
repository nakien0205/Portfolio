// Rocket journey after the night pond: the pond reflects a rocket, the camera
// flies to the real rocket at the far back, and the rocket launches.
// Spec: _bmad-output/implementation-artifacts/rocket-launch/00-spec.md

import { FROG_EYE } from "./nightPondCreatures.js";

export const ROCKET_PHASE = Object.freeze({
  POND: "pond",
  TO_ROCKET: "to-rocket",
  ROCKET_READY: "rocket-ready",
  RETURNING: "returning",
  LAUNCHING: "launching",
  CRUISE: "cruise",
  // The planet flyby (spec "Pass 8"): travelling between stops, or held at
  // one with its panel open.
  VOYAGING: "voyaging",
  AT_STOP: "at-stop",
  // Pass 10: into the sun, then out of the frog's eye back to the pond.
  SUN_DIVE: "sun-dive",
  FROG_RETURN: "frog-return",
});

// Launch site, far behind the pond (the pond's far bank is at z = -3.35).
export const ROCKET_SITE = Object.freeze({
  x: 0,
  z: -14,
  groundY: -0.82,
  mountHeight: 0.35,
});

// Falcon Heavy with a Dragon capsule, in world units, measured from the base
// of the rocket.
export const ROCKET_SHAPE = Object.freeze({
  radius: 0.17,
  firstStageHeight: 2.6,
  interstageHeight: 0.22,
  secondStageHeight: 0.85,
  trunkHeight: 0.25,
  capsuleHeight: 0.32,
  capsuleTopRadius: 0.09,
  noseHeight: 0.14,
  boosterOffset: 0.36,
  boosterNoseHeight: 0.45,
});

export const ROCKET_HEIGHT =
  ROCKET_SHAPE.firstStageHeight +
  ROCKET_SHAPE.interstageHeight +
  ROCKET_SHAPE.secondStageHeight +
  ROCKET_SHAPE.trunkHeight +
  ROCKET_SHAPE.capsuleHeight +
  ROCKET_SHAPE.noseHeight;

// Art-directed reflection decal in the middle of the pond (see the spec's
// realism note). Base at the far side, nose toward the viewer.
export const ROCKET_REFLECTION = Object.freeze({
  x: 0,
  z: -0.6,
  width: 1.0,
  length: 2.2,
});

export const JOURNEY_TIMING = Object.freeze({
  toRocket: 3.2,
  letterboxIn: 1.4,
  returnToPond: 2.4,
  ignition: 1.4,
  lift: 6.5,
  // Broadcast cuts, in seconds from the launch click.
  padShotEnd: 2.7,
  trackingShotEnd: 4.9,
  speedLinesStart: 4.9,
  speedLines: 1.6,
  // Boosters separate high up, once the sky is nearly black.
  separationStart: 6.6,
  separation: 2.2,
  // Stage separation, still in the alongside shot: the core engine cuts off,
  // the first stage drops away, then the second-stage engine lights.
  coreCutoff: 9.0,
  stageSeparation: 9.35,
  secondStageIgnition: 10.1,
  // The alongside camera has risen onto the upper stage; from here it holds
  // while the upper stage climbs up and out of the top of the frame.
  upperStageFramed: 11.2,
  // Space: orbit shot, then the sideways shot where the bars slide out. The
  // cut waits until the upper stage and its plume have left the frame.
  orbitShotStart: 11.9,
  sidewaysShotStart: 16.0,
  barsOutDelay: 0.6,
  barsOut: 1.6,
  sidewaysSettle: 3.5,
  hold: 4,
});

export const LAUNCH_DURATION = JOURNEY_TIMING.sidewaysShotStart + JOURNEY_TIMING.hold;

export const MAX_ALTITUDE = 80;

// Cinema width of the picture once the bars are in.
export const LETTERBOX_ASPECT = 2.39;

export const CAMERA_SHOT = Object.freeze({
  APPROACH: "approach",
  PAD: "pad",
  TRACKING: "tracking",
  ALONGSIDE: "alongside",
  ORBIT: "orbit",
  SIDEWAYS: "sideways",
  VOYAGE: "voyage",
  FROG: "frog",
});

// Lenses are vertical fields of view (degrees) of the visible picture, so a
// shot keeps its framing whether or not the bars are in.
export const JOURNEY_CAMERA = Object.freeze({
  pond: Object.freeze({
    position: Object.freeze([0, 6.315, 6.002]),
    target: Object.freeze([0, 0.1, 0]),
    lens: 42,
    fogNear: 8.96,
    fogFar: 17.6,
  }),
  // The approach cranes down and back over the near bank.
  approachControl: Object.freeze([0.6, 3.4, 8.6]),
  // Shot 1: long lens from beyond the pond, across the water.
  establishing: Object.freeze({
    // Right of centre and raised so the far-bank reeds clear the pad.
    position: Object.freeze([2, 1.9, 7]),
    target: Object.freeze([0, 2.1, ROCKET_SITE.z]),
    lens: 19,
    fogNear: 26,
    fogFar: 74,
  }),
  // Shot 2: low remote camera at the edge of the pad.
  pad: Object.freeze({
    position: Object.freeze([0.75, -0.66, ROCKET_SITE.z + 2.4]),
    target: Object.freeze([0, 0.95, ROCKET_SITE.z]),
    lens: 64,
    fogNear: 16,
    fogFar: 64,
  }),
  // Shot 3: far tracking telescope, front left. The lens keeps the rocket
  // at about 1 / framing of the picture height. The position lines the
  // rocket up with the moon about 3.7 s after the click, so it climbs
  // across the moon mid-shot.
  tracking: Object.freeze({
    position: Object.freeze([-4.44, 0.2, 3.78]),
    framing: 2.1,
    fogNear: 26,
    fogFar: 74,
  }),
  // Shot 4: level with the rocket, slowly dollying around it.
  alongside: Object.freeze({
    distance: 11,
    lens: 36,
    orbitStart: 0.32,
    orbitEnd: 0.06,
    upperStageRise: 1,
  }),
});

const UP = Object.freeze([0, 1, 0]);

function normalize(vector) {
  const length = Math.hypot(vector[0], vector[1], vector[2]) || 1;
  return vector.map((value) => value / length);
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function addScaled(a, b, scale) {
  return [a[0] + b[0] * scale, a[1] + b[1] * scale, a[2] + b[2] * scale];
}

// The space set is built far above the launch site; hard cuts hide the jump.
// Positions are relative to `origin`. The orbit camera looks down -z.
export const SPACE_SET = Object.freeze({
  origin: Object.freeze([0, 3000, 0]),
  rocketStart: Object.freeze([-1.35, 0.8, 0]),
  rocketDirection: Object.freeze(normalize([0.9, 0.38, -0.1])),
  rocketSpeed: 0.22,
  earthCentre: Object.freeze([-16.3, -17.7, -30.3]),
  earthRadius: 24,
  orbit: Object.freeze({
    position: Object.freeze([0, 0, 7]),
    drift: Object.freeze([0.15, 0.05, -0.3]),
    target: Object.freeze([0, 0.1, 0]),
    lens: 34,
    // Sun in band coordinates (-1..1): in the top-right corner.
    sun: Object.freeze([0.97, 0.97]),
  }),
  sideways: Object.freeze({
    distance: 6.3,
    lens: 30,
    // Rocket on screen (-1..1 of the full picture): slides in from the
    // right and settles right of centre.
    enterX: 1.25,
    settleX: 0.46,
    screenY: -0.11,
    // Screen direction of the flight: left, slightly up, a little away.
    flight: Object.freeze(normalize([-0.966, 0.259, -0.06])),
    // Sun in the top-left corner of the full picture.
    sun: Object.freeze([-0.98, 0.95]),
    nominalAspect: 1.7,
  }),
  fogNear: 1000,
  fogFar: 2000,
});

function bandTangents(lens) {
  const vertical = Math.tan((lens * Math.PI) / 360);
  return { vertical, horizontal: vertical * LETTERBOX_ASPECT };
}

// The one sun direction of the space set, chosen so the sun sits just past
// the top-right corner of the orbit shot.
export const SPACE_SUN_DIRECTION = Object.freeze(
  (() => {
    const { vertical, horizontal } = bandTangents(SPACE_SET.orbit.lens);
    return normalize([
      SPACE_SET.orbit.sun[0] * horizontal,
      SPACE_SET.orbit.sun[1] * vertical,
      -1,
    ]);
  })(),
);

// Camera axes of the sideways shot, turned so the same sun lands in the
// top-left corner and the flight points left (triad from two direction
// pairs: the sun is matched exactly, the flight as closely as possible).
export const SIDEWAYS_AXES = Object.freeze(
  (() => {
    const { sideways } = SPACE_SET;
    const horizontal = bandTangents(sideways.lens).horizontal;
    const vertical = horizontal / sideways.nominalAspect;
    const sunCamera = normalize([sideways.sun[0] * horizontal, sideways.sun[1] * vertical, -1]);
    const frame = (a, b) => {
      const n = normalize(cross(a, b));
      return [a, n, cross(a, n)];
    };
    const world = frame(SPACE_SUN_DIRECTION, SPACE_SET.rocketDirection);
    const cameraFrame = frame(sunCamera, sideways.flight);
    const toWorld = (v) => {
      const k = cameraFrame.map((axis) => axis[0] * v[0] + axis[1] * v[1] + axis[2] * v[2]);
      return [0, 1, 2].map((i) => world[0][i] * k[0] + world[1][i] * k[1] + world[2][i] * k[2]);
    };
    return {
      right: Object.freeze(toWorld([1, 0, 0])),
      up: Object.freeze(toWorld([0, 1, 0])),
      forward: Object.freeze(toWorld([0, 0, -1])),
      horizontal,
      vertical,
    };
  })(),
);

// World position of the upper stage at a launch-clock time.
export function getSpaceRocketPosition(launchClock = 0) {
  const travel = Math.max(0, launchClock - JOURNEY_TIMING.orbitShotStart);
  const start = addScaled(SPACE_SET.origin, SPACE_SET.rocketStart, 1);
  return addScaled(start, SPACE_SET.rocketDirection, SPACE_SET.rocketSpeed * travel);
}

export function isSpaceShot(shot) {
  return (
    shot === CAMERA_SHOT.ORBIT ||
    shot === CAMERA_SHOT.SIDEWAYS ||
    shot === CAMERA_SHOT.VOYAGE
  );
}

// ---------------------------------------------------------------------------
// Pass 8: the planet flyby. One voyage value drives it: 0 = the sideways
// hold, 1 = Venus, 2 = Mercury, 3 = the sun. Distances and sizes are
// art-directed (see the spec's realism notes).

export const VOYAGE_STOP = Object.freeze({
  HOLD: 0,
  VENUS: 1,
  MERCURY: 2,
  SUN: 3,
});

export const VOYAGE_LAST_STOP = VOYAGE_STOP.SUN;

export const VOYAGE_TIMING = Object.freeze({
  travel: 4.5,
  panelIn: 0.5,
  panelOut: 0.3,
});

// Camera axes that put world direction `worldA` at camera direction
// `cameraA` exactly and `worldB` as near `cameraB` as possible.
function alignAxes(worldA, worldB, cameraA, cameraB) {
  const frame = (a, b) => {
    const n = normalize(cross(a, b));
    return [a, n, cross(a, n)];
  };
  const world = frame(worldA, worldB);
  const cameraFrame = frame(cameraA, cameraB);
  const toWorld = (v) => {
    const k = cameraFrame.map((axis) => axis[0] * v[0] + axis[1] * v[1] + axis[2] * v[2]);
    return [0, 1, 2].map((i) => world[0][i] * k[0] + world[1][i] * k[1] + world[2][i] * k[2]);
  };
  return {
    right: toWorld([1, 0, 0]),
    up: toWorld([0, 1, 0]),
    forward: toWorld([0, 0, -1]),
  };
}

export const VOYAGE_SET = Object.freeze({
  // Distance travelled along the sun direction between two stops.
  leg: 70,
  // The voyage keeps the sideways lens and open gate, so the cut from the
  // hold is seamless.
  lens: SPACE_SET.sideways.lens,
  // Sun in camera space during the flyby: off-frame to the left, a little
  // up and a little behind, so the planets are lit from the left and more
  // than half lit.
  flybySun: Object.freeze(normalize([-1, 0.3, 0.45])),
  // Sun in the full picture (-1..1) at the last stop: left of centre.
  finalSun: Object.freeze([-0.34, 0.16]),
  // How much larger the sun looks at the last stop.
  sunGrowth: 5,
  // Rocket on screen (-1..1 of the full picture) and its distance from the
  // camera. Travel keeps open space ahead (to the left); stops park the
  // rocket left of the panel.
  travel: Object.freeze({ x: 0.34, y: -0.2, distance: 6.6 }),
  stop: Object.freeze({ x: -0.06, y: -0.52, distance: 6.6 }),
  finalStop: Object.freeze({ x: 0.04, y: -0.56, distance: 8.5 }),
  // How far into the frame the rocket points at the last stop (0 = flat
  // across the picture).
  finalHeadingDepth: 0.35,
  // Planets, framed for their stop: screen position (-1..1 of the full
  // picture), distance from the camera, and radius.
  planets: Object.freeze([
    Object.freeze({ id: "venus", stop: VOYAGE_STOP.VENUS, x: -0.43, y: 0.12, distance: 30, radius: 6.1 }),
    Object.freeze({ id: "mercury", stop: VOYAGE_STOP.MERCURY, x: -0.43, y: 0.1, distance: 26, radius: 3.9 }),
  ]),
  // Planets farther than this from the camera are hidden: the star sphere
  // has radius 60 and stars would draw over them.
  visibleDistance: 58,
});

function clampVoyage(voyage) {
  return Math.max(0, Math.min(VOYAGE_LAST_STOP, Number.isFinite(voyage) ? voyage : 0));
}

const VOYAGE_HOLD_POSITION = Object.freeze(getSpaceRocketPosition(LAUNCH_DURATION));

const FLYBY_AXES = Object.freeze(
  alignAxes(SPACE_SUN_DIRECTION, SIDEWAYS_AXES.up, VOYAGE_SET.flybySun, UP),
);

const FINAL_AXES = Object.freeze(
  alignAxes(
    SPACE_SUN_DIRECTION,
    SIDEWAYS_AXES.up,
    normalize([
      VOYAGE_SET.finalSun[0] * SIDEWAYS_AXES.horizontal,
      VOYAGE_SET.finalSun[1] * SIDEWAYS_AXES.vertical,
      -1,
    ]),
    UP,
  ),
);

export const VOYAGE_AXES = Object.freeze({ flyby: FLYBY_AXES, final: FINAL_AXES });

// The rocket flies straight toward the sun; the voyage value is already
// eased by the tween between stops.
export function getVoyageRocketPosition(voyage = 0, dive = 0) {
  const travel = VOYAGE_SET.leg * clampVoyage(voyage) + SUN_DIVE.rocketTravel * clamp01(dive) ** 2;
  return addScaled(VOYAGE_HOLD_POSITION, SPACE_SUN_DIRECTION, travel);
}

// Pass 10: from the sun stop the rocket races into the sun. The camera stays
// put and turns to centre the sun, which grows until it fills the frame.
export const SUN_DIVE = Object.freeze({
  duration: 3.2,
  // How far the rocket flies ahead: past the sun disc, which sits 50 units
  // from the camera, so it disappears into it.
  rocketTravel: 46,
  // Extra growth of the sun on top of the sun stop's: the disc's edge ends
  // well outside the frame corners.
  sunGrowth: 10,
  fadeStart: 2.6,
  fade: 0.7,
  blackHold: 0.35,
});

// At the last stop the camera looks toward the sun, so a rocket flying at
// it is seen from behind. It turns side-on instead, nose pointing at the sun
// in the picture and a little into the frame.
const FINAL_HEADING = Object.freeze(
  (() => {
    const { horizontal, vertical } = SIDEWAYS_AXES;
    const across = (VOYAGE_SET.finalSun[0] - VOYAGE_SET.finalStop.x) * horizontal;
    const upward = (VOYAGE_SET.finalSun[1] - VOYAGE_SET.finalStop.y) * vertical;
    const onScreen = normalize(addScaled(addScaled([0, 0, 0], FINAL_AXES.right, across), FINAL_AXES.up, upward));
    return normalize(addScaled(onScreen, FINAL_AXES.forward, VOYAGE_SET.finalHeadingDepth));
  })(),
);

// The rocket turns from its launch heading toward the sun on the way to
// Venus, and side-on to the camera on the way to the sun.
export function getVoyageRocketHeading(voyage = 0, dive = 0) {
  const value = clampVoyage(voyage);
  const toSun = normalize(
    lerpVector(SPACE_SET.rocketDirection, SPACE_SUN_DIRECTION, smoothstep(0, 0.7, value)),
  );
  const atStop = normalize(lerpVector(toSun, FINAL_HEADING, smoothstep(2.2, 2.95, value)));
  // The dive turns it nose-first into the sun.
  return normalize(lerpVector(atStop, SPACE_SUN_DIRECTION, smoothstep(0, 0.35, clamp01(dive))));
}

// Camera axes with the sun in the middle of the picture.
const CENTRED_AXES = Object.freeze(alignAxes(SPACE_SUN_DIRECTION, SIDEWAYS_AXES.up, [0, 0, -1], UP));

function blendAxes(a, b, t) {
  const forward = normalize(lerpVector(a.forward, b.forward, t));
  const roughUp = normalize(lerpVector(a.up, b.up, t));
  const right = normalize(cross(forward, roughUp));
  return { right, up: cross(right, forward), forward };
}

function getVoyageAxes(voyage) {
  if (voyage <= VOYAGE_STOP.VENUS) {
    return blendAxes(SIDEWAYS_AXES, FLYBY_AXES, smoothstep(0, 0.8, voyage));
  }
  if (voyage <= VOYAGE_STOP.MERCURY) {
    return FLYBY_AXES;
  }
  // The turn starts early so the sun rises into frame and grows through the
  // second half of the leg.
  return blendAxes(FLYBY_AXES, FINAL_AXES, smoothstep(2.05, 2.8, voyage));
}

function getStopFraming(stop) {
  if (stop === VOYAGE_STOP.HOLD) {
    const { settleX, screenY, distance } = SPACE_SET.sideways;
    return { x: settleX, y: screenY, distance };
  }
  return stop === VOYAGE_LAST_STOP ? VOYAGE_SET.finalStop : VOYAGE_SET.stop;
}

// Where the rocket sits in the picture: each leg eases from the stop it
// leaves to the travel framing and on to the stop it reaches.
function getVoyageFraming(voyage) {
  const leg = Math.min(Math.floor(voyage), VOYAGE_LAST_STOP - 1);
  const t = voyage - leg;
  const travel = VOYAGE_SET.travel;
  const [from, to, amount] =
    t < 0.5
      ? [getStopFraming(leg), travel, smoothstep(0, 0.5, t)]
      : [travel, getStopFraming(leg + 1), smoothstep(0.5, 1, t)];
  return {
    x: lerp(from.x, to.x, amount),
    y: lerp(from.y, to.y, amount),
    distance: lerp(from.distance, to.distance, amount),
  };
}

// Camera framing a world point at full-picture screen position (x, y).
function frameRocket(rocket, axes, framing) {
  const { horizontal, vertical } = SIDEWAYS_AXES;
  let target = addScaled(rocket, axes.right, -framing.x * framing.distance * horizontal);
  target = addScaled(target, axes.up, -framing.y * framing.distance * vertical);
  return { position: addScaled(target, axes.forward, -framing.distance), target };
}

function getVoyageCameraPose(voyage, dive = 0) {
  const value = clampVoyage(voyage);
  let axes = getVoyageAxes(value);
  let { position, target } = frameRocket(
    getVoyageRocketPosition(value),
    axes,
    getVoyageFraming(value),
  );
  if (dive > 0) {
    // The camera holds its place and turns to centre the sun.
    axes = blendAxes(axes, CENTRED_AXES, smoothstep(0, 0.6, clamp01(dive)));
    target = addScaled(position, axes.forward, 10);
  }
  return {
    shot: CAMERA_SHOT.VOYAGE,
    position,
    target,
    lens: VOYAGE_SET.lens,
    up: [...axes.up],
    fogNear: SPACE_SET.fogNear,
    fogFar: SPACE_SET.fogFar,
    damping: null,
    targetDamping: null,
    shake: 0,
    openGate: true,
  };
}

// World centres of the planets, placed so each lands at its framed spot when
// the camera reaches its stop.
export const VOYAGE_PLANETS = Object.freeze(
  VOYAGE_SET.planets.map((planet) => {
    const pose = getVoyageCameraPose(planet.stop);
    const axes = getVoyageAxes(planet.stop);
    const { horizontal, vertical } = SIDEWAYS_AXES;
    let centre = addScaled(pose.position, axes.forward, planet.distance);
    centre = addScaled(centre, axes.right, planet.x * planet.distance * horizontal);
    centre = addScaled(centre, axes.up, planet.y * planet.distance * vertical);
    return Object.freeze({ ...planet, centre: Object.freeze(centre) });
  }),
);

// The sun is infinitely far; arriving at it is shown by growing it.
export function getVoyageSunScale(voyage = 0, dive = 0) {
  const grow = smoothstep(2, 3, clampVoyage(voyage));
  const dived = smoothstep(0.15, 1, clamp01(dive));
  return (1 + (VOYAGE_SET.sunGrowth - 1) * grow * grow) * (1 + (SUN_DIVE.sunGrowth - 1) * dived * dived);
}

export function canDiveIntoSun(phase, stop) {
  return phase === ROCKET_PHASE.AT_STOP && stop === VOYAGE_LAST_STOP;
}

// Pass 10: out of the frog's eye. One progress value (0..1): pull back out
// of the pupil, hold while the frog croaks, crane up to the pond view.
export const FROG_RETURN = Object.freeze({
  duration: 6.5,
  fadeIn: 0.9,
  pullEnd: 0.45,
  holdEnd: 0.6,
  croakAt: 0.47,
  // Camera distance from the pupil: so close that the pupil fills the
  // frame, then out to a close-up of the frog.
  startGap: 0.03,
  closeUp: 1.15,
  // How far the camera rises above the eye's line while pulling back.
  rise: 0.35,
});

function getFrogPull(amount) {
  const t = clamp01(amount);
  const eased = 1 - (1 - t) ** 3;
  // Exponential distance: the zoom-out feels even at every scale.
  const gap = FROG_RETURN.startGap * (FROG_RETURN.closeUp / FROG_RETURN.startGap) ** eased;
  const direction = normalize(addScaled(FROG_EYE.outward, UP, FROG_RETURN.rise * eased));
  return {
    position: addScaled(FROG_EYE.pupil, direction, gap),
    target: lerpVector(FROG_EYE.pupil, FROG_EYE.head, smoothstep(0.5, 1, eased)),
  };
}

function getFrogReturnPose(progress) {
  const p = clamp01(progress);
  const { pond } = JOURNEY_CAMERA;
  const pull = getFrogPull(p / FROG_RETURN.pullEnd);
  const crane = smoothstep(FROG_RETURN.holdEnd, 1, p);
  const position = lerpVector(pull.position, pond.position, crane);
  position[1] += Math.sin(Math.PI * crane) * 0.6;
  const target = lerpVector(pull.target, pond.target, smoothstep(0, 0.8, crane));
  const fromPupil = Math.hypot(...position.map((value, axis) => value - FROG_EYE.pupil[axis]));
  return {
    shot: CAMERA_SHOT.FROG,
    position,
    target,
    lens: pond.lens,
    up: [...UP],
    // The near plane follows the camera in and out of the eye.
    near: Math.min(0.1, Math.max(0.003, fromPupil * 0.12)),
    fogNear: pond.fogNear,
    fogFar: pond.fogFar,
    damping: null,
    targetDamping: null,
    shake: 0,
  };
}

export function canStartVoyage(phase) {
  return phase === ROCKET_PHASE.CRUISE;
}

export function canContinueVoyage(phase, stop) {
  return phase === ROCKET_PHASE.AT_STOP && stop >= VOYAGE_STOP.VENUS && stop < VOYAGE_LAST_STOP;
}

function getSpaceCameraPose(shot, launchClock) {
  const { origin, orbit, sideways } = SPACE_SET;
  const common = {
    shot,
    fogNear: SPACE_SET.fogNear,
    fogFar: SPACE_SET.fogFar,
    damping: null,
    targetDamping: null,
    shake: 0,
  };

  if (shot === CAMERA_SHOT.ORBIT) {
    const progress = clamp01(
      (launchClock - JOURNEY_TIMING.orbitShotStart) /
        (JOURNEY_TIMING.sidewaysShotStart - JOURNEY_TIMING.orbitShotStart),
    );
    return {
      ...common,
      position: addScaled(addScaled(origin, orbit.position, 1), orbit.drift, progress),
      target: addScaled(origin, orbit.target, 1),
      lens: orbit.lens,
      up: [...UP],
      openGate: false,
    };
  }

  // Sideways: the camera flies with the rocket; the rocket slides in from
  // the right and settles.
  const { right, up, forward, horizontal, vertical } = SIDEWAYS_AXES;
  const settle = clamp01(
    (launchClock - JOURNEY_TIMING.sidewaysShotStart) / JOURNEY_TIMING.sidewaysSettle,
  );
  const eased = 1 - (1 - settle) ** 3;
  const screenX = lerp(sideways.enterX, sideways.settleX, eased);
  const rocket = getSpaceRocketPosition(launchClock);
  let target = addScaled(rocket, right, -screenX * sideways.distance * horizontal);
  target = addScaled(target, up, -sideways.screenY * sideways.distance * vertical);
  return {
    ...common,
    position: addScaled(target, forward, -sideways.distance),
    target,
    lens: sideways.lens,
    up: [...up],
    // The bars slide off and uncover more picture; the lens does not change.
    openGate: true,
  };
}

export function createJourneyMotionState() {
  return {
    phase: ROCKET_PHASE.POND,
    pointerX: 0,
    pointerY: 0,
    pointerActive: 0,
    pointerEventSequence: 0,
    pointerEventTime: 0,
    reflectionHover: 0,
    rocketHover: 0,
    toRocket: 0,
    ignition: 0,
    lift: 0,
    separation: 0,
    speedLines: 0,
    letterbox: 0,
    launchClock: 0,
    voyage: 0,
    dive: 0,
    frogReturn: 0,
    frogFacing: 0,
    frogCroakSequence: 0,
    snapSequence: 0,
  };
}

export function canLookAtRocket(phase, sceneReady) {
  return phase === ROCKET_PHASE.POND && sceneReady === true;
}

export function canLaunchRocket(phase) {
  return phase === ROCKET_PHASE.ROCKET_READY;
}

export function canReturnToPond(phase) {
  return (
    phase === ROCKET_PHASE.ROCKET_READY ||
    phase === ROCKET_PHASE.LAUNCHING ||
    phase === ROCKET_PHASE.CRUISE ||
    phase === ROCKET_PHASE.VOYAGING ||
    phase === ROCKET_PHASE.AT_STOP ||
    phase === ROCKET_PHASE.SUN_DIVE
  );
}

function clamp01(value) {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

function smoothstep(edge0, edge1, value) {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Lift progress is tweened linearly; the power curve makes the climb
// accelerate like a real launch.
export function getRocketAltitude(lift) {
  return MAX_ALTITUDE * clamp01(lift) ** 2.4;
}

// Height of the rocket's centre above the world origin.
export function getRocketCentreY(altitude) {
  return (
    ROCKET_SITE.groundY +
    ROCKET_SITE.mountHeight +
    ROCKET_HEIGHT * 0.5 +
    altitude
  );
}

// How far the night sky has turned into space.
export function getSpaceAmount(altitude) {
  return smoothstep(8, 50, altitude);
}

// Side boosters drift outward, tilt away and fall behind the core.
export function getBoosterSeparation(separation) {
  const p = clamp01(separation);
  return {
    x: ROCKET_SHAPE.boosterOffset + 1.9 * p ** 1.3,
    y: -4.2 * p * p,
    tilt: 0.7 * p,
  };
}

// Upper-stage acceleration out of the alongside frame (units per s²,
// halved): clears the frame, plume included, about 0.2 s before the cut.
export const UPPER_STAGE_CLIMB = 2.4;

// First-stage separation, from the launch clock. `drop` and `drift` move the
// spent first stage away from the upper stage (scene units), `tilt` is its
// slow tumble (radians), `frame` lifts the alongside camera onto the upper
// stage, and the thrust values fade the engines.
export function getStageSeparation(launchClock = 0) {
  const clock = Number.isFinite(launchClock) ? launchClock : 0;
  const { coreCutoff, stageSeparation, secondStageIgnition, upperStageFramed } = JOURNEY_TIMING;
  const t = Math.max(0, clock - stageSeparation);
  const burn = Math.max(0, clock - secondStageIgnition);
  return {
    coreThrust: 1 - smoothstep(coreCutoff, coreCutoff + 0.2, clock),
    separated: clock >= stageSeparation,
    // A soft push from the separation pushers, then it falls behind.
    drop: t > 0 ? -(0.35 * t + 0.9 * t * t) : 0,
    drift: 0.06 * t,
    tilt: 0.14 * t,
    // A puff of gas at the joint as the stages part.
    puff: t > 0 ? Math.exp(-t * 4) * smoothstep(0, 0.06, t) : 0,
    secondStageThrust: smoothstep(secondStageIgnition, secondStageIgnition + 0.5, clock),
    frame: smoothstep(stageSeparation, upperStageFramed, clock),
    // Once its engine lights, the upper stage accelerates away upward
    // (scene units above its place on the stack).
    climb: UPPER_STAGE_CLIMB * burn * burn,
  };
}

function lerpVector(a, b, t) {
  return [0, 1, 2].map((axis) => lerp(a[axis], b[axis], t));
}

// Blend two lenses in tangent space so the zoom feels even.
function lerpLens(a, b, t) {
  const toRad = Math.PI / 180;
  const tanA = Math.tan((a * toRad) / 2);
  const tanB = Math.tan((b * toRad) / 2);
  return (2 * Math.atan(lerp(tanA, tanB, t))) / toRad;
}

// Full-canvas vertical field of view that shows `lens` inside the visible
// band once the bars are `amount` of the way in.
export function getLetterboxFov(lens, aspect, amount = 0) {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9;
  const band = Math.min(1, safeAspect / LETTERBOX_ASPECT);
  const visible = lerp(1, band, clamp01(amount));
  const toRad = Math.PI / 180;
  return (2 * Math.atan(Math.tan((lens * toRad) / 2) / visible)) / toRad;
}

export function getCameraShot(launchClock = 0, voyage = 0, frogReturn = 0) {
  if (frogReturn > 0) {
    return CAMERA_SHOT.FROG;
  }
  if (voyage > 0) {
    return CAMERA_SHOT.VOYAGE;
  }
  if (!(launchClock > 0)) {
    return CAMERA_SHOT.APPROACH;
  }
  if (launchClock < JOURNEY_TIMING.padShotEnd) {
    return CAMERA_SHOT.PAD;
  }
  if (launchClock < JOURNEY_TIMING.trackingShotEnd) {
    return CAMERA_SHOT.TRACKING;
  }
  if (launchClock < JOURNEY_TIMING.orbitShotStart) {
    return CAMERA_SHOT.ALONGSIDE;
  }
  if (launchClock < JOURNEY_TIMING.sidewaysShotStart) {
    return CAMERA_SHOT.ORBIT;
  }
  return CAMERA_SHOT.SIDEWAYS;
}

// Camera pose for the current journey values. `damping` is how the rig eases
// toward the pose (null = locked to it); `shake` is the handheld amount.
export function getJourneyCameraPose({
  toRocket = 0,
  lift = 0,
  ignition = 0,
  launchClock = 0,
  voyage = 0,
  dive = 0,
  frogReturn = 0,
} = {}) {
  const shot = getCameraShot(launchClock, voyage, frogReturn);
  if (shot === CAMERA_SHOT.FROG) {
    return getFrogReturnPose(frogReturn);
  }
  if (shot === CAMERA_SHOT.VOYAGE) {
    return getVoyageCameraPose(voyage, dive);
  }
  if (isSpaceShot(shot)) {
    return getSpaceCameraPose(shot, launchClock);
  }
  const { pond, establishing, pad, tracking, alongside } = JOURNEY_CAMERA;
  const altitude = getRocketAltitude(lift);
  const rocketCentre = [ROCKET_SITE.x, getRocketCentreY(altitude), ROCKET_SITE.z];

  if (shot === CAMERA_SHOT.PAD) {
    return {
      shot,
      position: [...pad.position],
      target: [...pad.target],
      lens: pad.lens,
      fogNear: pad.fogNear,
      fogFar: pad.fogFar,
      damping: null,
      targetDamping: null,
      shake: 0.012 * clamp01(ignition) * (1 - smoothstep(1, 4, altitude) * 0.6),
    };
  }

  if (shot === CAMERA_SHOT.TRACKING) {
    const distance = Math.hypot(
      rocketCentre[0] - tracking.position[0],
      rocketCentre[1] - tracking.position[1],
      rocketCentre[2] - tracking.position[2],
    );
    const lens =
      (2 * Math.atan((ROCKET_HEIGHT * tracking.framing) / 2 / distance) * 180) /
      Math.PI;
    return {
      shot,
      position: [...tracking.position],
      target: rocketCentre,
      lens,
      fogNear: tracking.fogNear,
      fogFar: tracking.fogFar,
      damping: null,
      // The operator follows the rocket with a slight lag.
      targetDamping: 9,
      shake: 0.004,
    };
  }

  if (shot === CAMERA_SHOT.ALONGSIDE) {
    const orbit = lerp(
      alongside.orbitStart,
      alongside.orbitEnd,
      smoothstep(JOURNEY_TIMING.trackingShotEnd, LAUNCH_DURATION, launchClock),
    );
    // After separation the camera rises onto the upper stage and lets the
    // first stage fall out of the bottom of the frame.
    const rise = alongside.upperStageRise * getStageSeparation(launchClock).frame;
    return {
      shot,
      position: [
        rocketCentre[0] + Math.sin(orbit) * alongside.distance,
        rocketCentre[1] + 0.2 + rise,
        rocketCentre[2] + Math.cos(orbit) * alongside.distance,
      ],
      target: [rocketCentre[0], rocketCentre[1] + 0.1 + rise, rocketCentre[2]],
      lens: alongside.lens,
      fogNear: 40,
      fogFar: 120,
      damping: null,
      targetDamping: null,
      shake: 0.002,
    };
  }

  // Approach: crane down from the pond view to the establishing shot while
  // the gaze turns to the launch site early and the lens zooms in late.
  const t = clamp01(toRocket);
  const a = (1 - t) * (1 - t);
  const b = 2 * (1 - t) * t;
  const c = t * t;
  const position = [0, 1, 2].map(
    (axis) =>
      a * pond.position[axis] +
      b * JOURNEY_CAMERA.approachControl[axis] +
      c * establishing.position[axis],
  );
  return {
    shot,
    position,
    target: lerpVector(pond.target, establishing.target, smoothstep(0, 0.6, t)),
    lens: lerpLens(pond.lens, establishing.lens, smoothstep(0.25, 1, t)),
    fogNear: lerp(pond.fogNear, establishing.fogNear, t),
    fogFar: lerp(pond.fogFar, establishing.fogFar, t),
    damping: 7,
    targetDamping: 7,
    shake: 0,
  };
}

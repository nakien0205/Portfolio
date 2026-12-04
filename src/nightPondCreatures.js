// Night Pond creatures: fish movement and frog timing.
// Plain JavaScript so behaviour can be tested without WebGL.

import { NIGHT_POND } from "./nightPondFireflies.js";

export const FROG = Object.freeze({
  // Sits on the large right-hand lily pad, turned three-quarters to the camera.
  x: 3.25,
  z: 0.62,
  rotationY: -0.62,
  scale: 1.8,
  minBlinkGapSeconds: 2.2,
  maxBlinkGapSeconds: 5.5,
  blinkSeconds: 0.16,
  minCroakGapSeconds: 6,
  maxCroakGapSeconds: 11,
  croakPuffSeconds: 0.32,
});

export const FISH = Object.freeze({
  cruiseSpeed: 0.32,
  riseSpeed: 0.55,
  maxTurnRate: 1.3,
  waypointReach: 0.35,
  swimArea: 0.74, // fraction of the pond ellipse used for waypoints
  centreClearance: 0.8,
  hiveMinimumFollowers: 3,
  hiveNoticeDistance: 3.2,
  surfaceReach: 0.28,
  minCooldownSeconds: 6,
  maxCooldownSeconds: 10,
  minIdleRiseSeconds: 11,
  maxIdleRiseSeconds: 19,
  depthRate: 1.4,
});

export const FISH_LOOKS = Object.freeze([
  // A muted koi and a silver-blue fish (the sketch's blue fish).
  Object.freeze({ seed: 11, length: 0.74, back: "#3a2416", body: "#c9733a", belly: "#e8b07a" }),
  Object.freeze({ seed: 29, length: 0.64, back: "#16263d", body: "#5f86ad", belly: "#b9cfe0" }),
]);

export function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function pondEllipseDistance(x, z) {
  return Math.hypot(
    (x - NIGHT_POND.pondCenterX) / NIGHT_POND.pondRadiusX,
    (z - NIGHT_POND.pondCenterZ) / NIGHT_POND.pondRadiusZ,
  );
}

function pickWaypoint(random) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * FISH.swimArea;
    const x = NIGHT_POND.pondCenterX + Math.cos(angle) * radius * NIGHT_POND.pondRadiusX;
    const z = NIGHT_POND.pondCenterZ + Math.sin(angle) * radius * NIGHT_POND.pondRadiusZ;
    if (Math.hypot(x, z) > FISH.centreClearance) {
      return { x, z };
    }
  }
  return { x: NIGHT_POND.pondCenterX - 2, z: NIGHT_POND.pondCenterZ };
}

export function createFishSchool(looks = FISH_LOOKS) {
  return looks.map((look) => {
    const random = createRandom(look.seed);
    const start = pickWaypoint(random);
    const waypoint = pickWaypoint(random);
    return {
      look,
      random,
      x: start.x,
      z: start.z,
      heading: Math.atan2(waypoint.x - start.x, waypoint.z - start.z),
      speed: FISH.cruiseSpeed,
      waypoint,
      mode: "cruise", // "cruise" | "rise"
      depth: 1, // 1 = deep and faint, 0 = touching the surface
      cooldown: lerp(2, 5, random()),
      idleRiseIn: lerp(FISH.minIdleRiseSeconds, FISH.maxIdleRiseSeconds, random()),
      swimPhase: random() * Math.PI * 2,
    };
  });
}

function wrapAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/**
 * Advance the fish. `hive` is the firefly hive (or null). Returns ripple
 * events `{ x, z, strength }` for fish that kissed the surface this step.
 */
export function stepFishSchool(school, delta, hive) {
  const step = Math.max(0, Math.min(0.05, Number.isFinite(delta) ? delta : 0));
  const ripples = [];
  const hiveReady =
    hive &&
    hive.recruitedCount >= FISH.hiveMinimumFollowers &&
    pondEllipseDistance(hive.centroid.x, hive.centroid.z) < 0.9;

  for (const fish of school) {
    fish.cooldown = Math.max(0, fish.cooldown - step);
    fish.idleRiseIn -= step;

    if (fish.mode === "cruise" && fish.cooldown === 0) {
      const hiveDistance = hiveReady
        ? Math.hypot(hive.centroid.x - fish.x, hive.centroid.z - fish.z)
        : Infinity;
      if (hiveDistance < FISH.hiveNoticeDistance) {
        fish.mode = "rise";
        fish.followHive = true;
      } else if (fish.idleRiseIn <= 0) {
        fish.mode = "rise";
        fish.followHive = false;
        fish.waypoint = pickWaypoint(fish.random);
      }
    }

    if (fish.mode === "rise" && fish.followHive) {
      if (hiveReady) {
        fish.waypoint = { x: hive.centroid.x, z: hive.centroid.z };
      } else {
        // The hive moved away from the water: give up and sink back.
        fish.mode = "cruise";
        fish.followHive = false;
        fish.cooldown = 2;
        fish.waypoint = pickWaypoint(fish.random);
      }
    }

    const dx = fish.waypoint.x - fish.x;
    const dz = fish.waypoint.z - fish.z;
    const distance = Math.hypot(dx, dz);

    if (fish.mode === "rise" && distance < FISH.surfaceReach && fish.depth < 0.2) {
      ripples.push({ x: fish.x, z: fish.z, strength: fish.followHive ? 1 : 0.7 });
      fish.mode = "cruise";
      fish.followHive = false;
      fish.cooldown = lerp(FISH.minCooldownSeconds, FISH.maxCooldownSeconds, fish.random());
      fish.idleRiseIn = lerp(FISH.minIdleRiseSeconds, FISH.maxIdleRiseSeconds, fish.random());
      fish.waypoint = pickWaypoint(fish.random);
    } else if (fish.mode === "cruise" && distance < FISH.waypointReach) {
      fish.waypoint = pickWaypoint(fish.random);
    }

    // Turn gradually toward the waypoint; the turn limit gives curved paths.
    const desiredHeading = Math.atan2(fish.waypoint.x - fish.x, fish.waypoint.z - fish.z);
    const turn = wrapAngle(desiredHeading - fish.heading);
    const maxTurn = FISH.maxTurnRate * step;
    fish.heading = wrapAngle(fish.heading + Math.max(-maxTurn, Math.min(maxTurn, turn)));

    // Slow down near a surface target so the fish can arrive instead of circling.
    const targetSpeed =
      fish.mode === "rise"
        ? FISH.riseSpeed * Math.min(1, Math.max(0.3, distance / 0.8))
        : FISH.cruiseSpeed;
    fish.speed = lerp(fish.speed, targetSpeed, Math.min(1, step * 2));
    fish.x += Math.sin(fish.heading) * fish.speed * step;
    fish.z += Math.cos(fish.heading) * fish.speed * step;

    // Never leave the water: steer back in if near the bank.
    if (pondEllipseDistance(fish.x, fish.z) > 0.86) {
      fish.waypoint = { x: NIGHT_POND.pondCenterX * 0.5, z: NIGHT_POND.pondCenterZ };
      const back = pondEllipseDistance(fish.x, fish.z);
      if (back > 0.9) {
        const scale = 0.9 / back;
        fish.x = NIGHT_POND.pondCenterX + (fish.x - NIGHT_POND.pondCenterX) * scale;
        fish.z = NIGHT_POND.pondCenterZ + (fish.z - NIGHT_POND.pondCenterZ) * scale;
      }
    }

    const targetDepth = fish.mode === "rise" && distance < 1.4 ? 0 : 1;
    const depthStep = FISH.depthRate * step;
    fish.depth += Math.max(-depthStep, Math.min(depthStep, targetDepth - fish.depth));
    fish.swimPhase += step * (4 + fish.speed * 9);
  }

  return ripples;
}

/** Schedules blinks and croaks for the frog. */
export function createFrogTimer(seed = 5) {
  const random = createRandom(seed);
  return {
    random,
    time: 0,
    nextBlink: lerp(1, 3, random()),
    nextCroak: lerp(3, 6, random()),
    blink: 0, // 0 open, 1 closed
    puff: 0, // throat puff amount 0..1
  };
}

export function stepFrogTimer(timer, delta) {
  const step = Math.max(0, Math.min(0.05, Number.isFinite(delta) ? delta : 0));
  timer.time += step;
  const t = timer.time;

  const blinkAge = t - timer.nextBlink;
  if (blinkAge >= FROG.blinkSeconds) {
    timer.nextBlink = t + lerp(FROG.minBlinkGapSeconds, FROG.maxBlinkGapSeconds, timer.random());
    timer.blink = 0;
  } else if (blinkAge >= 0) {
    timer.blink = Math.sin((blinkAge / FROG.blinkSeconds) * Math.PI);
  } else {
    timer.blink = 0;
  }

  // A croak is two quick throat puffs.
  const croakAge = t - timer.nextCroak;
  const puffs = FROG.croakPuffSeconds;
  if (croakAge >= puffs * 2.4) {
    timer.nextCroak = t + lerp(FROG.minCroakGapSeconds, FROG.maxCroakGapSeconds, timer.random());
    timer.puff = 0;
  } else if (croakAge >= 0) {
    const local = croakAge < puffs ? croakAge / puffs : (croakAge - puffs * 1.4) / puffs;
    timer.puff = local >= 0 && local <= 1 ? Math.sin(local * Math.PI) : 0;
  } else {
    timer.puff = 0;
  }

  return timer;
}

/** Starts a croak now (two throat puffs), whatever the schedule says. */
export function triggerFrogCroak(timer) {
  timer.nextCroak = timer.time;
  return timer;
}

// Frog parts measured in the frog's own space (see NightPondCreatures.jsx).
// The eye on the camera side is the +x one; its eyeball centre is the head
// offset + the eye group + the ball offset.
const FROG_PARTS = Object.freeze({
  eyeBall: Object.freeze([0.093, 0.241, 0.162]),
  eyeRadius: 0.048,
  pupilDepth: 0.044,
  pupilHalfWidth: 0.026,
  pupilHalfHeight: 0.014,
  head: Object.freeze([0, 0.15, 0.13]),
});

function frogToWorld(local) {
  const angle = FROG.rotationY;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const [x, y, z] = local.map((value) => value * FROG.scale);
  return [
    FROG.x + x * cos + z * sin,
    NIGHT_POND.waterY + 0.008 + y,
    FROG.z - x * sin + z * cos,
  ];
}

/**
 * World anchor of the frog's camera-side eye with the head facing forward
 * and the pupil centred: eyeball centre, pupil centre, the direction the
 * eye looks (the frog's forward), sizes in world units, and the head centre.
 */
export const FROG_EYE = Object.freeze(
  (() => {
    const forward = [Math.sin(FROG.rotationY), 0, Math.cos(FROG.rotationY)];
    const ball = frogToWorld(FROG_PARTS.eyeBall);
    const pupilOffset = FROG_PARTS.pupilDepth * FROG.scale;
    return {
      ball: Object.freeze(ball),
      pupil: Object.freeze(ball.map((value, axis) => value + forward[axis] * pupilOffset)),
      outward: Object.freeze(forward),
      radius: FROG_PARTS.eyeRadius * FROG.scale,
      pupilHalfWidth: FROG_PARTS.pupilHalfWidth * FROG.scale,
      pupilHalfHeight: FROG_PARTS.pupilHalfHeight * FROG.scale,
      head: Object.freeze(frogToWorld(FROG_PARTS.head)),
    };
  })(),
);

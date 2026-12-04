// Night Pond opening: scene layout constants and the firefly hive simulation.
// Plain JavaScript so the behaviour can be tested without WebGL.

export const NIGHT_POND = Object.freeze({
  waterY: -0.86,
  groundY: -0.82,
  pondCenterX: 0,
  pondCenterZ: -0.5,
  pondRadiusX: 6.2,
  pondRadiusZ: 2.85,
  cursorHoverHeight: 0.42,
  moonDirection: Object.freeze([0.25, 0.45, -1]),
});

export const FIREFLY_HIVE = Object.freeze({
  count: 56,
  seed: 20261124,
  // Gathering circle around the cursor (world units). Fireflies follow only
  // while inside it.
  recruitRadius: 1.5,
  // Seconds a follower may stay outside the circle before it gives up.
  // Prevents flicker for fireflies orbiting right at the edge.
  dropOutGraceSeconds: 0.35,
  // Temporary: draw the circle so its size can be tuned. Turn off when asked.
  showGatherCircle: true,
  // How much cursor history the hive can follow.
  trailSeconds: 1.4,
  // Each recruit follows the cursor's trail this far in the past.
  minDelaySeconds: 0.15,
  maxDelaySeconds: 0.5,
  // Loose cloud around the followed trail point.
  minOrbitRadius: 0.1,
  maxOrbitRadius: 0.48,
  minOrbitSpeed: 0.35,
  maxOrbitSpeed: 0.9,
  // Steering limits: these are what make movement gradual.
  followMaxSpeed: 3.2,
  followMaxAcceleration: 7,
  followSlowRadius: 0.7,
  wildMaxSpeed: 0.34,
  wildMaxAcceleration: 0.9,
  wildSlowRadius: 0.5,
  // After the pointer leaves, recruits drift away one by one.
  minReleaseSeconds: 0.1,
  maxReleaseSeconds: 1.8,
  homeReturnRate: 0.04,
  minAltitude: 0.12,
  maxAltitude: 1.15,
});

function createRandom(seed) {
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

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function randomPointOverPond(random, spread) {
  const angle = random() * Math.PI * 2;
  const radius = Math.sqrt(random()) * spread;
  return [
    NIGHT_POND.pondCenterX + Math.cos(angle) * radius * NIGHT_POND.pondRadiusX,
    NIGHT_POND.pondCenterZ + Math.sin(angle) * radius * NIGHT_POND.pondRadiusZ,
  ];
}

export function createFireflyHive(config = FIREFLY_HIVE) {
  const random = createRandom(config.seed);
  const flies = [];

  for (let index = 0; index < config.count; index += 1) {
    const [x, z] = randomPointOverPond(random, index % 5 === 0 ? 1.15 : 0.92);
    const y =
      NIGHT_POND.waterY +
      lerp(config.minAltitude + 0.06, config.maxAltitude * 0.75, random());

    flies.push({
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      spawnX: x,
      spawnY: y,
      spawnZ: z,
      homeX: x,
      homeY: y,
      homeZ: z,
      wanderPhase: random() * Math.PI * 2,
      wanderSpeed: lerp(0.12, 0.32, random()),
      wanderRadius: lerp(0.25, 0.7, random()),
      recruited: false,
      releaseAt: -1,
      outsideSince: -1,
      delay: lerp(config.minDelaySeconds, config.maxDelaySeconds, random()),
      orbitRadius: lerp(config.minOrbitRadius, config.maxOrbitRadius, random()),
      orbitSpeed:
        lerp(config.minOrbitSpeed, config.maxOrbitSpeed, random()) *
        (random() < 0.5 ? -1 : 1),
      orbitPhase: random() * Math.PI * 2,
      orbitTilt: lerp(0.04, 0.14, random()),
      releaseOffset: lerp(
        config.minReleaseSeconds,
        config.maxReleaseSeconds,
        random(),
      ),
      blinkPhase: random() * Math.PI * 2,
      blinkSpeed: lerp(0.5, 1.3, random()),
      glow: 0.4,
    });
  }

  return {
    config,
    flies,
    time: 0,
    pointerActive: false,
    cursor: { x: 0, y: NIGHT_POND.waterY + NIGHT_POND.cursorHoverHeight, z: 0 },
    // Ring buffer of recent cursor positions: [time, x, y, z] per sample.
    trail: [],
    recruitedCount: 0,
    centroid: { x: 0, y: 0, z: 0 },
    positions: new Float32Array(config.count * 3),
    glows: new Float32Array(config.count),
  };
}

export function sampleCursorTrail(hive, time) {
  const trail = hive.trail;
  if (trail.length === 0) {
    return hive.cursor;
  }

  if (time <= trail[0][0]) {
    const [, x, y, z] = trail[0];
    return { x, y, z };
  }

  const newest = trail[trail.length - 1];
  if (time >= newest[0]) {
    return { x: newest[1], y: newest[2], z: newest[3] };
  }

  for (let index = trail.length - 1; index > 0; index -= 1) {
    const before = trail[index - 1];
    const after = trail[index];
    if (time >= before[0] && time <= after[0]) {
      const span = after[0] - before[0];
      const t = span > 0 ? (time - before[0]) / span : 1;
      return {
        x: lerp(before[1], after[1], t),
        y: lerp(before[2], after[2], t),
        z: lerp(before[3], after[3], t),
      };
    }
  }

  return { x: newest[1], y: newest[2], z: newest[3] };
}

function steerToward(fly, targetX, targetY, targetZ, maxSpeed, maxAcceleration, slowRadius, delta) {
  const dx = targetX - fly.x;
  const dy = targetY - fly.y;
  const dz = targetZ - fly.z;
  const distance = Math.hypot(dx, dy, dz);

  let desiredX = 0;
  let desiredY = 0;
  let desiredZ = 0;
  if (distance > 1e-5) {
    const speed = maxSpeed * Math.min(1, distance / slowRadius);
    desiredX = (dx / distance) * speed;
    desiredY = (dy / distance) * speed;
    desiredZ = (dz / distance) * speed;
  }

  let steerX = desiredX - fly.vx;
  let steerY = desiredY - fly.vy;
  let steerZ = desiredZ - fly.vz;
  const steerLength = Math.hypot(steerX, steerY, steerZ);
  const maxSteer = maxAcceleration * delta;
  if (steerLength > maxSteer) {
    const scale = maxSteer / steerLength;
    steerX *= scale;
    steerY *= scale;
    steerZ *= scale;
  }

  fly.vx += steerX;
  fly.vy += steerY;
  fly.vz += steerZ;
  fly.x += fly.vx * delta;
  fly.y += fly.vy * delta;
  fly.z += fly.vz * delta;
}

/**
 * Advance the hive by `delta` seconds.
 * `input` is `{ active, x, y, z }`: the cursor position on the hover plane.
 */
export function stepFireflyHive(hive, delta, input) {
  const config = hive.config;
  const step = clamp(Number.isFinite(delta) ? delta : 0, 0, 0.05);
  hive.time += step;
  const time = hive.time;
  const active = Boolean(input?.active);

  if (active) {
    hive.cursor.x = input.x;
    hive.cursor.y = input.y;
    hive.cursor.z = input.z;
    hive.trail.push([time, input.x, input.y, input.z]);
  }

  const oldestAllowed = time - config.trailSeconds;
  while (hive.trail.length > 2 && hive.trail[1][0] < oldestAllowed) {
    hive.trail.shift();
  }

  if (!active && hive.pointerActive) {
    // Pointer just left: schedule a staggered release.
    for (const fly of hive.flies) {
      if (fly.recruited) {
        fly.releaseAt = time + fly.releaseOffset;
      }
    }
  }
  hive.pointerActive = active;

  const minimumY = NIGHT_POND.waterY + config.minAltitude;
  const maximumY = NIGHT_POND.waterY + config.maxAltitude;
  const recruitRadiusSquared = config.recruitRadius ** 2;
  let recruitedCount = 0;
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;

  hive.flies.forEach((fly, index) => {
    if (active) {
      // Following lasts only while the firefly is inside the circle. This is
      // 56 distance checks per frame, which costs far less than drawing.
      const dx = fly.x - hive.cursor.x;
      const dy = (fly.y - hive.cursor.y) * 0.6;
      const dz = fly.z - hive.cursor.z;
      const inside = dx * dx + dy * dy + dz * dz < recruitRadiusSquared;
      if (inside) {
        fly.recruited = true;
        fly.releaseAt = -1;
        fly.outsideSince = -1;
      } else if (fly.recruited) {
        if (fly.outsideSince < 0) {
          fly.outsideSince = time;
        } else if (time - fly.outsideSince >= config.dropOutGraceSeconds) {
          fly.recruited = false;
          fly.outsideSince = -1;
          fly.homeX = fly.x;
          fly.homeY = clamp(fly.y, minimumY + 0.05, maximumY - 0.2);
          fly.homeZ = fly.z;
        }
      }
    } else if (fly.recruited && fly.releaseAt >= 0 && time >= fly.releaseAt) {
      fly.recruited = false;
      fly.releaseAt = -1;
      fly.homeX = fly.x;
      fly.homeY = clamp(fly.y, minimumY + 0.05, maximumY - 0.2);
      fly.homeZ = fly.z;
    }

    if (fly.recruited) {
      const anchor = sampleCursorTrail(hive, time - fly.delay);
      const angle = fly.orbitPhase + time * fly.orbitSpeed;
      const targetX = anchor.x + Math.cos(angle) * fly.orbitRadius;
      const targetZ = anchor.z + Math.sin(angle) * fly.orbitRadius;
      const targetY =
        anchor.y + Math.sin(angle * 1.7 + fly.blinkPhase) * fly.orbitTilt;
      steerToward(
        fly,
        targetX,
        targetY,
        targetZ,
        config.followMaxSpeed,
        config.followMaxAcceleration,
        config.followSlowRadius,
        step,
      );
      recruitedCount += 1;
      sumX += fly.x;
      sumY += fly.y;
      sumZ += fly.z;
    } else {
      const homeBlend = Math.min(1, step * config.homeReturnRate);
      fly.homeX = lerp(fly.homeX, fly.spawnX, homeBlend);
      fly.homeY = lerp(fly.homeY, fly.spawnY, homeBlend);
      fly.homeZ = lerp(fly.homeZ, fly.spawnZ, homeBlend);
      const phase = fly.wanderPhase + time * fly.wanderSpeed;
      steerToward(
        fly,
        fly.homeX + Math.sin(phase) * fly.wanderRadius,
        fly.homeY + Math.sin(phase * 1.3 + fly.blinkPhase) * 0.12,
        fly.homeZ + Math.cos(phase * 0.7 + fly.wanderPhase) * fly.wanderRadius * 0.6,
        config.wildMaxSpeed,
        config.wildMaxAcceleration,
        config.wildSlowRadius,
        step,
      );
    }

    if (fly.y < minimumY) {
      fly.y = minimumY;
      fly.vy = Math.max(0, fly.vy);
    } else if (fly.y > maximumY) {
      fly.y = maximumY;
      fly.vy = Math.min(0, fly.vy);
    }

    // Wild fireflies blink slowly; hive members glow steadier and brighter.
    const pulse = Math.sin(time * fly.blinkSpeed * Math.PI + fly.blinkPhase);
    const wildGlow = 0.15 + 0.85 * Math.pow(Math.max(0, pulse), 3);
    const hiveGlow = 0.72 + 0.28 * (0.5 + 0.5 * pulse);
    const targetGlow = fly.recruited ? hiveGlow : wildGlow;
    fly.glow = lerp(fly.glow, targetGlow, Math.min(1, step * 6));

    hive.positions[index * 3] = fly.x;
    hive.positions[index * 3 + 1] = fly.y;
    hive.positions[index * 3 + 2] = fly.z;
    hive.glows[index] = fly.glow;
  });

  hive.recruitedCount = recruitedCount;
  if (recruitedCount > 0) {
    hive.centroid.x = sumX / recruitedCount;
    hive.centroid.y = sumY / recruitedCount;
    hive.centroid.z = sumZ / recruitedCount;
  }

  return hive;
}

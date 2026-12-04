export const DARK_POOL_RENDERER_OPTIONS = Object.freeze({
  alpha: false,
  antialias: true,
  powerPreference: "high-performance",
});

export const DARK_POOL_CAMERA = Object.freeze({
  target: Object.freeze([0, 0.1, 0]),
  orbitDistance: 5.4,
  // The opening frames the whole night pond; the hub view moves back in.
  dormantDistanceScale: 1.6,
  dormantElevationDegrees: 46,
  activatedElevationDegrees: 90,
  activatedFramingAspect: 0.86,
  fovDegrees: 42,
  fogNear: 5.6,
  fogFar: 11,
});

export const DARK_POOL_WATER = Object.freeze({
  surfaceSize: 14,
  surfaceY: -0.86,
  surfaceSegments: 192,
  simulationResolution: 192,
  fixedStepSeconds: 1 / 60,
  maxSubsteps: 2,
  waveStiffness: 0.16,
  velocityDamping: 0.89,
  heightDamping: 0.955,
  maximumHeight: 0.028,
  maximumVelocity: 0.02,
  strokeRadius: 0.0125,
  strokeReferenceTravel: 0.006,
  strokeMinimumTravel: 0.0005,
  strokeMaximumGapMs: 140,
  strokeMinimumSpeed: 0.025,
  strokeMaximumSpeed: 0.9,
  strokeMinimumStrength: 0.0018,
  strokeMaximumStrength: 0.01,
  settleSteps: 54,
});

export const DARK_POOL_LIGHT = Object.freeze({
  color: "#6ac6bb",
  coreColor: "#effffb",
  surfaceOffset: 0.26,
  pearlRadius: 0.055,
  haloScale: 0.3,
  positionDamping: 18,
  strengthDamping: 13,
  movementEpsilon: 0.0005,
  strengthEpsilon: 0.001,
  range: 1.6,
  pointIntensity: 0.34,
  decay: 2,
  lotusNearRadius: 0.75,
  lotusFarRadius: 1.9,
  fresnelF0: 0.02,
  contactShadowRadius: 0.26,
  contactShadowStrength: 0.18,
  reflectionRadius: 0.22,
  reflectionStrength: 0.14,
});

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

export function getDarkPoolPointerStroke(
  startX,
  startY,
  startTime,
  endX,
  endY,
  endTime,
) {
  const elapsedMs = endTime - startTime;
  if (
    !Number.isFinite(elapsedMs) ||
    elapsedMs <= 0 ||
    elapsedMs > DARK_POOL_WATER.strokeMaximumGapMs
  ) {
    return null;
  }

  const deltaX = endX - startX;
  const deltaY = endY - startY;
  const travel = Math.hypot(deltaX, deltaY);
  if (
    !Number.isFinite(travel) ||
    travel < DARK_POOL_WATER.strokeMinimumTravel
  ) {
    return null;
  }

  const speed = travel / (elapsedMs / 1000);
  if (speed < DARK_POOL_WATER.strokeMinimumSpeed) {
    return null;
  }

  const speedProgress = clamp(
    (speed - DARK_POOL_WATER.strokeMinimumSpeed) /
      (DARK_POOL_WATER.strokeMaximumSpeed -
        DARK_POOL_WATER.strokeMinimumSpeed),
    0,
    1,
  );
  const easedSpeedProgress =
    speedProgress * speedProgress * (3 - 2 * speedProgress);
  const distanceDose = clamp(
    travel / DARK_POOL_WATER.strokeReferenceTravel,
    0,
    1,
  );

  return {
    directionX: deltaX / travel,
    directionY: deltaY / travel,
    distanceDose,
    elapsedMs,
    speed,
    travel,
    strength:
      (DARK_POOL_WATER.strokeMinimumStrength +
        (DARK_POOL_WATER.strokeMaximumStrength -
          DARK_POOL_WATER.strokeMinimumStrength) *
          easedSpeedProgress) *
      distanceDose,
  };
}

export function getDarkPoolCameraDistance(aspect, topDownProgress) {
  const safeAspect =
    Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9;
  const progress = Math.max(0, Math.min(1, topDownProgress));
  const activatedScale = Math.max(
    1,
    DARK_POOL_CAMERA.activatedFramingAspect / safeAspect,
  );

  return (
    DARK_POOL_CAMERA.orbitDistance *
    (DARK_POOL_CAMERA.dormantDistanceScale +
      (activatedScale - DARK_POOL_CAMERA.dormantDistanceScale) * progress)
  );
}

export function getDarkPoolCameraPosition(
  elevationDegrees,
  horizontalOffset = 0,
) {
  const clampedElevation = Math.max(0, Math.min(90, elevationDegrees));
  const elevationRadians = (clampedElevation * Math.PI) / 180;
  const horizontalRadius =
    Math.cos(elevationRadians) * DARK_POOL_CAMERA.orbitDistance;
  const clampedOffset = Math.max(
    -horizontalRadius,
    Math.min(horizontalRadius, horizontalOffset),
  );
  const depth = Math.sqrt(
    Math.max(0, horizontalRadius ** 2 - clampedOffset ** 2),
  );

  return [
    clampedOffset,
    DARK_POOL_CAMERA.target[1] +
      Math.sin(elevationRadians) * DARK_POOL_CAMERA.orbitDistance,
    depth,
  ];
}

export function supportsDarkPoolWebGL(targetDocument) {
  try {
    const canvas = targetDocument?.createElement?.("canvas");
    const context = canvas?.getContext?.(
      "webgl2",
      DARK_POOL_RENDERER_OPTIONS,
    );

    if (!context) {
      return false;
    }

    try {
      context.getExtension?.("WEBGL_lose_context")?.loseContext();
    } catch {
      // Releasing the short-lived probe is best-effort only.
    }

    return true;
  } catch {
    return false;
  }
}

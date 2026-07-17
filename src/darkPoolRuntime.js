export const DARK_POOL_RENDERER_OPTIONS = Object.freeze({
  alpha: false,
  antialias: true,
  powerPreference: "high-performance",
});

export const DARK_POOL_CAMERA = Object.freeze({
  target: Object.freeze([0, 0.1, 0]),
  orbitDistance: 5.4,
  dormantElevationDegrees: 30,
  activatedElevationDegrees: 90,
  activatedFramingAspect: 0.86,
  fovDegrees: 42,
  fogNear: 4.8,
  fogFar: 10,
});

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
    (1 + (activatedScale - 1) * progress)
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

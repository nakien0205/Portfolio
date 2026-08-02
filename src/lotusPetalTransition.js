import { createLotusDocumentAssemblyOwner } from "./lotusDocumentAssembly.js";

export const LOTUS_PETAL_TRANSITION_PHASES = Object.freeze([
  "capture",
  "disassemble",
  "escape",
  "storm",
  "storm-covered",
  "clearing",
  "assemble-ready",
  "cursor-attracting",
  "cursor-placing",
  "loose-fading",
  "assembly-paused",
  "keyboard-sweeping",
  "document-ready",
]);

export const LOTUS_PETAL_TRANSITION_PROGRESS_KEYS = Object.freeze([
  "petalCaptureProgress",
  "petalDissolveProgress",
  "petalEscapeProgress",
  "petalFloodProgress",
  "petalCoverProgress",
  "petalFinishProgress",
]);

export const LOTUS_PETAL_TRANSITION_DEFAULTS = Object.freeze({
  timeline: Object.freeze({
    dissolveComplete: 1.15,
    disassembleDuration: 3.25,
    escapeStartOffset: 0.35,
    escapeDuration: 4.05,
    stormStartOffset: 3.65,
    stormDuration: 3.35,
    clearingDuration: 3.2,
  }),
  disassembly: Object.freeze({
    releaseDurationMin: 0.2,
    releaseDurationRange: 0.1,
    releaseDelayNoise: 0.025,
    emergenceWindow: 0.08,
  }),
  escape: Object.freeze({
    releasePathPortion: 0.24,
    entryStagger: 0.22,
    entryWindow: 0.78,
    distance: 5.6,
    controlAdvance: 1.15,
    controlBend: 1.05,
    endBend: 0.36,
    depthLift: 0.42,
    distanceVariation: 0.12,
    curveVariation: 0.14,
    depthVariation: 0.18,
    laneVariation: 0.16,
    streamVariation: 0.045,
  }),
  flood: Object.freeze({
    startXPercent: -6,
    startYPercent: 6,
    endXPercent: 0,
    endYPercent: 0,
    startClipPath:
      "polygon(-50% 46%, 150% 246%, 150% 300%, -50% 300%)",
    endClipPath:
      "polygon(-50% -190%, 150% 10%, 150% 300%, -50% 300%)",
  }),
});

export const LOTUS_FRAGMENT_STORM_SELECTED_LEAD_COUNT = 3200;
export const LOTUS_FRAGMENT_STORM_DRAW_LIMIT = 4096;
export const LOTUS_FRAGMENT_STORM_TOTAL_LIMIT = 12800;
export const LOTUS_FRAGMENT_STORM_COVERAGE_PROGRESS = 1;

export const LOTUS_FRAGMENT_STORM_LAYER_ORDER = Object.freeze([
  "far",
  "middle",
  "foreground",
]);

export const LOTUS_FRAGMENT_STORM_LAYERS = Object.freeze({
  far: Object.freeze({
    count: 3200,
    columns: 80,
    rows: 40,
    seed: 0x2f31a7,
    delayMin: 0,
    delayMax: 0.12,
    durationMin: 0.72,
    durationMax: 0.88,
    travelMin: 2.65,
    travelMax: 3.35,
    scaleMin: 0.017,
    scaleMax: 0.029,
    jitter: 0.42,
    renderOrder: 40,
  }),
  middle: Object.freeze({
    count: 2400,
    columns: 60,
    rows: 40,
    seed: 0x79b4d3,
    delayMin: 0.16,
    delayMax: 0.28,
    durationMin: 0.6,
    durationMax: 0.72,
    travelMin: 2.9,
    travelMax: 3.7,
    scaleMin: 0.028,
    scaleMax: 0.052,
    jitter: 0.44,
    renderOrder: 50,
  }),
  foreground: Object.freeze({
    count: 800,
    columns: 40,
    rows: 20,
    seed: 0xc63de9,
    delayMin: 0.34,
    delayMax: 0.46,
    durationMin: 0.48,
    durationMax: 0.54,
    travelMin: 3.15,
    travelMax: 4.15,
    scaleMin: 0.06,
    scaleMax: 0.125,
    jitter: 0.48,
    renderOrder: 60,
  }),
});

export const LOTUS_FRAGMENT_STORM_CLEARING_LAYERS = Object.freeze({
  far: Object.freeze({
    distance: 3.9,
    cullProgress: 0.9,
  }),
  middle: Object.freeze({
    distance: 3.7,
    cullProgress: 0.95,
  }),
  foreground: Object.freeze({
    distance: 3.45,
    cullProgress: 1,
  }),
});

const VECTOR_EPSILON = 1e-8;

function assertFiniteTuple(value, length, label) {
  if (
    !Array.isArray(value) ||
    value.length !== length ||
    value.some((entry) => !Number.isFinite(entry))
  ) {
    throw new TypeError(
      `${label} must contain exactly ${length} finite numbers.`,
    );
  }
}

function addVectors(left, right) {
  return left.map((value, index) => value + right[index]);
}

function subtractVectors(left, right) {
  return left.map((value, index) => value - right[index]);
}

function scaleVector(vector, scalar) {
  return vector.map((value) => value * scalar);
}

function dotVectors(left, right) {
  return left.reduce(
    (total, value, index) => total + value * right[index],
    0,
  );
}

function crossVectors(left, right) {
  return [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0],
  ];
}

function normalizeVector(vector, label) {
  assertFiniteTuple(vector, 3, label);
  const length = Math.hypot(...vector);
  if (length <= VECTOR_EPSILON) {
    throw new TypeError(`${label} must have a non-zero length.`);
  }

  return vector.map((value) => value / length);
}

function projectVectorOntoPlane(vector, normal, label) {
  const projection = addVectors(
    vector,
    scaleVector(normal, -dotVectors(vector, normal)),
  );
  return normalizeVector(projection, label);
}

function freezeEscapeBasis(escapeBasis, lotusCenter) {
  if (!escapeBasis || typeof escapeBasis !== "object") {
    throw new TypeError(
      "The captured petal source requires an escape basis.",
    );
  }

  [
    ["sourceOrigin", escapeBasis.sourceOrigin],
    ["screenRight", escapeBasis.screenRight],
    ["screenUp", escapeBasis.screenUp],
    ["depthDirection", escapeBasis.depthDirection],
    ["edgeDirection", escapeBasis.edgeDirection],
    ["curveDirection", escapeBasis.curveDirection],
  ].forEach(([label, value]) => {
    assertFiniteTuple(value, 3, `escapeBasis.${label}`);
  });
  assertFiniteTuple(
    escapeBasis.edgeScreenDirection,
    2,
    "escapeBasis.edgeScreenDirection",
  );

  return Object.freeze({
    center: Object.freeze([...lotusCenter]),
    sourceOrigin: Object.freeze([...escapeBasis.sourceOrigin]),
    screenRight: Object.freeze([...escapeBasis.screenRight]),
    screenUp: Object.freeze([...escapeBasis.screenUp]),
    depthDirection: Object.freeze([
      ...escapeBasis.depthDirection,
    ]),
    edgeDirection: Object.freeze([...escapeBasis.edgeDirection]),
    curveDirection: Object.freeze([
      ...escapeBasis.curveDirection,
    ]),
    edgeScreenDirection: Object.freeze([
      ...escapeBasis.edgeScreenDirection,
    ]),
  });
}

function freezeSelectionSnapshot(selectionSnapshot) {
  if (
    !selectionSnapshot ||
    typeof selectionSnapshot.destinationId !== "string" ||
    selectionSnapshot.destinationId.length === 0 ||
    typeof selectionSnapshot.chapterRef !== "string" ||
    selectionSnapshot.chapterRef.length === 0
  ) {
    throw new TypeError(
      "A petal transition requires a valid selection snapshot.",
    );
  }

  return Object.freeze({
    destinationId: selectionSnapshot.destinationId,
    chapterRef: selectionSnapshot.chapterRef,
    revisit: selectionSnapshot.revisit === true,
  });
}

function freezeSourceCapture(sourceCapture, destinationId) {
  if (
    !sourceCapture ||
    sourceCapture.destinationId !== destinationId
  ) {
    throw new TypeError(
      "The captured petal source must match the selected destination.",
    );
  }

  assertFiniteTuple(
    sourceCapture.petalToLotusMatrix,
    16,
    "petalToLotusMatrix",
  );
  assertFiniteTuple(
    sourceCapture.lotusCenter,
    3,
    "lotusCenter",
  );
  const escapeBasis = freezeEscapeBasis(
    sourceCapture.escapeBasis,
    sourceCapture.lotusCenter,
  );

  return Object.freeze({
    destinationId,
    petalToLotusMatrix: Object.freeze([
      ...sourceCapture.petalToLotusMatrix,
    ]),
    lotusCenter: Object.freeze([...sourceCapture.lotusCenter]),
    escapeBasis,
  });
}

export function clampLotusPetalTransitionProgress(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.min(1, value));
}

export function createLotusPetalTransitionProgress(
  initialValues = {},
) {
  return Object.fromEntries(
    LOTUS_PETAL_TRANSITION_PROGRESS_KEYS.map((key) => [
      key,
      clampLotusPetalTransitionProgress(initialValues[key]),
    ]),
  );
}

function requireFiniteUnitSample(value, label) {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }

  return clampLotusPetalTransitionProgress(value);
}

function smoothstepUnit(value) {
  const bounded = clampLotusPetalTransitionProgress(value);
  return bounded * bounded * (3 - 2 * bounded);
}

export function createLotusPetalDisassemblyProfile({
  tipProgress,
  releaseDurationSample,
  releaseDelaySample,
}) {
  const boundedTipProgress = requireFiniteUnitSample(
    tipProgress,
    "tipProgress",
  );
  const boundedDurationSample = requireFiniteUnitSample(
    releaseDurationSample,
    "releaseDurationSample",
  );
  const boundedDelaySample = requireFiniteUnitSample(
    releaseDelaySample,
    "releaseDelaySample",
  );
  const tuning = LOTUS_PETAL_TRANSITION_DEFAULTS.disassembly;

  return Object.freeze({
    releaseDelay: clampLotusPetalTransitionProgress(
      1 -
        boundedTipProgress +
        (boundedDelaySample * 2 - 1) * tuning.releaseDelayNoise,
    ),
    releaseDuration:
      tuning.releaseDurationMin +
      boundedDurationSample * tuning.releaseDurationRange,
  });
}

export function advanceLotusPetalDisassemblyProgress(
  progress,
  requestedProgress,
) {
  if (
    !progress ||
    typeof progress !== "object" ||
    !("petalDissolveProgress" in progress)
  ) {
    throw new TypeError(
      "Disassembly progress requires a transition progress object.",
    );
  }

  const nextProgress = Math.max(
    clampLotusPetalTransitionProgress(
      progress.petalDissolveProgress,
    ),
    clampLotusPetalTransitionProgress(requestedProgress),
  );
  progress.petalDissolveProgress = nextProgress;
  return nextProgress;
}

export function sampleLotusPetalDisassemblyState(
  profile,
  dissolveProgress,
) {
  if (
    !Number.isFinite(profile?.releaseDelay) ||
    !Number.isFinite(profile?.releaseDuration) ||
    profile.releaseDuration <= 0
  ) {
    throw new TypeError(
      "A disassembly sample requires a finite release profile.",
    );
  }

  const normalizedDissolveProgress =
    clampLotusPetalTransitionProgress(dissolveProgress);
  const dissolveComplete =
    LOTUS_PETAL_TRANSITION_DEFAULTS.timeline.dissolveComplete;
  const shaderDissolveProgress =
    normalizedDissolveProgress * dissolveComplete;
  const releaseStart = clampLotusPetalTransitionProgress(
    profile.releaseDelay,
  );
  const releaseEnd = Math.min(
    dissolveComplete,
    releaseStart + profile.releaseDuration,
  );
  const releaseWindow = Math.max(
    releaseEnd - releaseStart,
    Number.EPSILON,
  );
  const releaseProgress = smoothstepUnit(
    (shaderDissolveProgress - releaseStart) / releaseWindow,
  );
  const particleAlpha = smoothstepUnit(
    releaseProgress /
      LOTUS_PETAL_TRANSITION_DEFAULTS.disassembly.emergenceWindow,
  );

  return Object.freeze({
    dissolveProgress: normalizedDissolveProgress,
    shaderDissolveProgress,
    releaseProgress,
    particleAlpha,
    released: releaseProgress > 0,
  });
}

export function sampleLotusPetalTransitionProfileValue(
  seed,
  particleIndex,
  channel = 0,
) {
  if (
    !Number.isInteger(seed) ||
    !Number.isInteger(particleIndex) ||
    particleIndex < 0 ||
    !Number.isInteger(channel) ||
    channel < 0
  ) {
    throw new TypeError(
      "Transition profile inputs must be non-negative integers.",
    );
  }

  let value =
    (seed ^
      Math.imul(particleIndex + 1, 0x9e3779b1) ^
      Math.imul(channel + 1, 0x85ebca6b)) >>>
    0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  value = (value ^ (value >>> 16)) >>> 0;
  return value / 4294967296;
}

export function getLotusFragmentStormLayerConfig(layer) {
  const config = LOTUS_FRAGMENT_STORM_LAYERS[layer];
  if (!config) {
    throw new RangeError(`Unknown fragment storm layer "${layer}".`);
  }

  return config;
}

export function getLotusFragmentStormClearingConfig(layer) {
  const config = LOTUS_FRAGMENT_STORM_CLEARING_LAYERS[layer];
  if (!config) {
    throw new RangeError(
      `Unknown fragment storm clearing layer "${layer}".`,
    );
  }

  return config;
}

export function createLotusFragmentStormBudget(
  layerCounts = {},
) {
  const counts = Object.fromEntries(
    LOTUS_FRAGMENT_STORM_LAYER_ORDER.map((layer) => {
      const requestedCount =
        layerCounts[layer] ??
        getLotusFragmentStormLayerConfig(layer).count;
      if (
        !Number.isInteger(requestedCount) ||
        requestedCount < 1 ||
        requestedCount > LOTUS_FRAGMENT_STORM_DRAW_LIMIT
      ) {
        throw new RangeError(
          `Fragment storm layer "${layer}" must contain between 1 and ${LOTUS_FRAGMENT_STORM_DRAW_LIMIT} instances.`,
        );
      }
      return [layer, requestedCount];
    }),
  );
  const stormCount = Object.values(counts).reduce(
    (total, count) => total + count,
    0,
  );
  const totalCount =
    LOTUS_FRAGMENT_STORM_SELECTED_LEAD_COUNT + stormCount;
  if (totalCount > LOTUS_FRAGMENT_STORM_TOTAL_LIMIT) {
    throw new RangeError(
      `The fragment storm peak cannot exceed ${LOTUS_FRAGMENT_STORM_TOTAL_LIMIT} logical fragments.`,
    );
  }

  return Object.freeze({
    selectedLeadCount: LOTUS_FRAGMENT_STORM_SELECTED_LEAD_COUNT,
    layerCounts: Object.freeze(counts),
    stormCount,
    totalCount,
    drawCount: 1 + LOTUS_FRAGMENT_STORM_LAYER_ORDER.length,
    perDrawLimit: LOTUS_FRAGMENT_STORM_DRAW_LIMIT,
    totalLimit: LOTUS_FRAGMENT_STORM_TOTAL_LIMIT,
  });
}

export function createLotusFragmentStormInstanceProfile({
  layer,
  instanceIndex,
}) {
  const config = getLotusFragmentStormLayerConfig(layer);
  const clearingConfig =
    getLotusFragmentStormClearingConfig(layer);
  if (
    !Number.isInteger(instanceIndex) ||
    instanceIndex < 0 ||
    instanceIndex >= config.count
  ) {
    throw new RangeError(
      `Fragment storm instance index must be between 0 and ${config.count - 1} for layer "${layer}".`,
    );
  }

  const sample = (channel) =>
    sampleLotusPetalTransitionProfileValue(
      config.seed,
      instanceIndex,
      channel,
    );
  const signedSample = (channel) => sample(channel) * 2 - 1;
  const column = instanceIndex % config.columns;
  const row = Math.floor(instanceIndex / config.columns);
  const normalizedX =
    (column + 0.5 + signedSample(0) * config.jitter) /
    config.columns;
  const normalizedY =
    (row + 0.5 + signedSample(1) * config.jitter) /
    config.rows;
  const delay =
    config.delayMin +
    (config.delayMax - config.delayMin) * sample(2);
  const requestedDuration =
    config.durationMin +
    (config.durationMax - config.durationMin) * sample(3);
  const duration = Math.min(requestedDuration, 1 - delay);
  const travelDistance =
    config.travelMin +
    (config.travelMax - config.travelMin) * sample(4);
  const scale =
    config.scaleMin +
    (config.scaleMax - config.scaleMin) * sample(5);

  return Object.freeze({
    id: `${layer}-${instanceIndex}`,
    layer,
    instanceIndex,
    seed: config.seed,
    lane: Object.freeze([
      -1.14 + normalizedX * 2.28,
      -1.18 + normalizedY * 2.36,
    ]),
    shape: Object.freeze([
      scale * (0.62 + sample(6) * 0.72),
      scale * (0.88 + sample(7) * 0.5),
    ]),
    depth: LOTUS_FRAGMENT_STORM_LAYER_ORDER.indexOf(layer),
    delay,
    duration,
    speed: travelDistance / Math.max(duration, VECTOR_EPSILON),
    travelDistance,
    clearingDistance: clearingConfig.distance,
    cullProgress: clearingConfig.cullProgress,
    travelDirection: Object.freeze([1, 1]),
    rotation: Object.freeze([
      signedSample(8) * Math.PI,
      signedSample(9) * Math.PI,
      signedSample(10) * Math.PI,
    ]),
    spin: signedSample(11) * (3.2 + sample(12) * 6.8),
    colorIndex: Math.min(4, Math.floor(sample(13) * 5)),
    tone: sample(14),
  });
}

export function sampleLotusFragmentStormMotion({
  profile,
  stormProgress,
  clearingProgress = 0,
  aspect = 1,
}) {
  if (
    !profile ||
    !Array.isArray(profile.lane) ||
    profile.lane.length !== 2 ||
    !Number.isFinite(profile.delay) ||
    !Number.isFinite(profile.duration) ||
    profile.duration <= 0 ||
    !Number.isFinite(profile.travelDistance) ||
    profile.travelDistance <= 0 ||
    !Number.isFinite(aspect) ||
    aspect <= 0
  ) {
    throw new TypeError(
      "Fragment storm motion requires a finite layer profile and positive aspect.",
    );
  }

  const progress =
    clampLotusPetalTransitionProgress(stormProgress);
  const finishProgress =
    clampLotusPetalTransitionProgress(clearingProgress);
  const clearingConfig =
    getLotusFragmentStormClearingConfig(profile.layer);
  const rawLocalProgress = Math.max(
    0,
    (progress - profile.delay) / profile.duration,
  );
  const localProgress =
    clampLotusPetalTransitionProgress(rawLocalProgress);
  const postArrivalProgress = Math.max(
    0,
    rawLocalProgress - 1,
  );
  const directionLength = Math.hypot(1 / aspect, 1);
  const direction = [1 / aspect / directionLength, 1 / directionLength];
  const timeline = LOTUS_PETAL_TRANSITION_DEFAULTS.timeline;
  const continuityDistance =
    (profile.travelDistance * 0.16) /
    profile.duration *
    (timeline.clearingDuration / timeline.stormDuration);
  const acceleratedDistance = Math.max(
    0,
    (profile.clearingDistance ?? clearingConfig.distance) -
      continuityDistance,
  );
  const clearingDistance =
    continuityDistance * finishProgress +
    acceleratedDistance * finishProgress * finishProgress;
  const remainingDistance =
    profile.travelDistance * (1 - localProgress);
  const position = [
    profile.lane[0] -
      direction[0] * remainingDistance +
      direction[0] *
        profile.travelDistance *
        postArrivalProgress *
        0.16 +
      direction[0] * clearingDistance,
    profile.lane[1] -
      direction[1] * remainingDistance +
      direction[1] *
        profile.travelDistance *
        postArrivalProgress *
        0.16 +
      direction[1] * clearingDistance,
  ];
  const stormVelocityMagnitude =
    progress > profile.delay
      ? profile.travelDistance /
        profile.duration /
        timeline.stormDuration *
        (localProgress < 1 ? 1 : 0.16)
      : 0;
  const clearingVelocityMagnitude =
    finishProgress > 0
      ? (continuityDistance +
          2 * acceleratedDistance * finishProgress) /
        timeline.clearingDuration
      : stormVelocityMagnitude;
  const velocity =
    stormVelocityMagnitude > 0
      ? [
          direction[0] * clearingVelocityMagnitude,
          direction[1] * clearingVelocityMagnitude,
        ]
      : [0, 0];
  const coverageInterlock = smoothstepUnit(
    (progress - 0.94) / 0.058,
  );
  const coverageExpansion =
    1 +
    coverageInterlock *
      (6 - Math.min(profile.depth, 2) * 1.875);
  const conservativeExtent =
    Math.max(...profile.shape) * coverageExpansion * 1.75;
  const offscreen =
    position[0] - conservativeExtent / aspect > 1 ||
    position[1] - conservativeExtent > 1;

  return Object.freeze({
    fragmentId: profile.id,
    seed: profile.seed,
    progress,
    clearingProgress: finishProgress,
    localProgress,
    position: Object.freeze(position),
    velocity: Object.freeze(velocity),
    direction: Object.freeze(direction),
    clearingDistance,
    offscreen,
    directionProjection:
      velocity[0] * direction[0] + velocity[1] * direction[1],
  });
}

export function isLotusFragmentStormCoverageComplete(progress) {
  return (
    clampLotusPetalTransitionProgress(progress) >=
    LOTUS_FRAGMENT_STORM_COVERAGE_PROGRESS
  );
}

export function canRetireLotusSceneForFragmentStorm(progress) {
  return (
    progress &&
    progress.petalDissolveProgress === 1 &&
    progress.petalEscapeProgress === 1 &&
    isLotusFragmentStormCoverageComplete(
      progress.petalFloodProgress,
    ) &&
    progress.petalCoverProgress === 1
  );
}

export function isLotusFragmentStormLayerCleared(
  layer,
  finishProgress,
) {
  return (
    clampLotusPetalTransitionProgress(finishProgress) >=
    getLotusFragmentStormClearingConfig(layer).cullProgress
  );
}

export function createLotusFragmentStormClearingState({
  progress,
  sceneRetired,
  destinationCallbackCount = 0,
}) {
  if (
    !progress ||
    typeof progress !== "object" ||
    !Number.isInteger(destinationCallbackCount) ||
    destinationCallbackCount < 0
  ) {
    throw new TypeError(
      "Fragment storm clearing requires progress and a non-negative destination callback count.",
    );
  }

  const finishProgress = clampLotusPetalTransitionProgress(
    progress.petalFinishProgress,
  );
  const layerVisibility = Object.freeze(
    Object.fromEntries(
      LOTUS_FRAGMENT_STORM_LAYER_ORDER.map((layer) => [
        layer,
        !isLotusFragmentStormLayerCleared(
          layer,
          finishProgress,
        ),
      ]),
    ),
  );
  const visibleLayerCount = Object.values(layerVisibility).filter(
    Boolean,
  ).length;
  const culledLayerCount =
    LOTUS_FRAGMENT_STORM_LAYER_ORDER.length - visibleLayerCount;
  const obsoleteDestinationHandoffFired =
    destinationCallbackCount > 0;
  const assembleReady =
    canRetireLotusSceneForFragmentStorm(progress) &&
    sceneRetired === true &&
    finishProgress === 1 &&
    visibleLayerCount === 0 &&
    !obsoleteDestinationHandoffFired;

  return Object.freeze({
    phase: assembleReady
      ? LOTUS_PETAL_TRANSITION_PHASES[6]
      : LOTUS_PETAL_TRANSITION_PHASES[5],
    finishProgress,
    layerVisibility,
    visibleLayerCount,
    culledLayerCount,
    assembleReady,
    demandRenderActive: !assembleReady && visibleLayerCount > 0,
    destinationCallbackCount,
    obsoleteDestinationHandoffFired,
  });
}

export function createLotusPetalEscapeBasis({
  cameraRight,
  cameraUp,
  cameraDepth,
  petalToLotusMatrix,
  lotusPlaneNormal = [0, 1, 0],
  lotusCenter = [0, 0, 0],
}) {
  assertFiniteTuple(lotusCenter, 3, "lotusCenter");
  assertFiniteTuple(
    petalToLotusMatrix,
    16,
    "petalToLotusMatrix",
  );

  const planeNormal = normalizeVector(
    lotusPlaneNormal,
    "lotusPlaneNormal",
  );
  const screenRight = projectVectorOntoPlane(
    cameraRight,
    planeNormal,
    "cameraRight",
  );
  const projectedCameraUp = projectVectorOntoPlane(
    cameraUp,
    planeNormal,
    "cameraUp",
  );
  let screenUp = normalizeVector(
    crossVectors(planeNormal, screenRight),
    "screenUp",
  );
  if (dotVectors(screenUp, projectedCameraUp) < 0) {
    screenUp = scaleVector(screenUp, -1);
  }

  const depthDirection = normalizeVector(
    cameraDepth,
    "cameraDepth",
  );
  const sourceOrigin = [
    petalToLotusMatrix[12],
    petalToLotusMatrix[13],
    petalToLotusMatrix[14],
  ];
  const sourceOffset = subtractVectors(sourceOrigin, lotusCenter);
  const screenOffset = [
    dotVectors(sourceOffset, screenRight),
    dotVectors(sourceOffset, screenUp),
  ];
  const screenOffsetLength = Math.hypot(...screenOffset);
  const edgeScreenDirection =
    screenOffsetLength <= VECTOR_EPSILON
      ? [0, 1]
      : screenOffset.map(
          (value) => value / screenOffsetLength,
        );
  const edgeDirection = normalizeVector(
    addVectors(
      scaleVector(screenRight, edgeScreenDirection[0]),
      scaleVector(screenUp, edgeScreenDirection[1]),
    ),
    "escapeEdgeDirection",
  );
  const curveDirection = normalizeVector(
    addVectors(
      scaleVector(screenRight, -edgeScreenDirection[1]),
      scaleVector(screenUp, edgeScreenDirection[0]),
    ),
    "escapeCurveDirection",
  );

  return Object.freeze({
    center: Object.freeze([...lotusCenter]),
    sourceOrigin: Object.freeze(sourceOrigin),
    screenRight: Object.freeze(screenRight),
    screenUp: Object.freeze(screenUp),
    depthDirection: Object.freeze(depthDirection),
    edgeDirection: Object.freeze(edgeDirection),
    curveDirection: Object.freeze(curveDirection),
    edgeScreenDirection: Object.freeze(edgeScreenDirection),
  });
}

export function createLotusPetalEscapeProfile({
  seed,
  particleIndex,
}) {
  const tuning = LOTUS_PETAL_TRANSITION_DEFAULTS.escape;
  const sample = (channel) =>
    sampleLotusPetalTransitionProfileValue(
      seed,
      particleIndex,
      channel,
    );
  const signedSample = (channel) => sample(channel) * 2 - 1;

  return Object.freeze({
    distanceScale:
      1 + signedSample(0) * tuning.distanceVariation,
    curveScale:
      1 + signedSample(1) * tuning.curveVariation,
    depthScale:
      1 + signedSample(2) * tuning.depthVariation,
    laneOffset: signedSample(3) * tuning.laneVariation,
    streamOffset:
      signedSample(4) * tuning.streamVariation,
  });
}

function resolveEscapeTuning(overrides = {}) {
  const tuning = {
    ...LOTUS_PETAL_TRANSITION_DEFAULTS.escape,
    ...overrides,
  };
  [
    "releasePathPortion",
    "entryStagger",
    "entryWindow",
    "distance",
    "controlAdvance",
    "controlBend",
    "endBend",
    "depthLift",
  ].forEach((key) => {
    if (!Number.isFinite(tuning[key])) {
      throw new TypeError(`Escape tuning "${key}" must be finite.`);
    }
  });
  if (
    tuning.releasePathPortion < 0 ||
    tuning.releasePathPortion > 1 ||
    tuning.entryWindow <= 0 ||
    tuning.distance <= 0 ||
    tuning.controlAdvance < 0 ||
    tuning.controlBend < 0 ||
    tuning.endBend < 0 ||
    tuning.depthLift < 0
  ) {
    throw new RangeError(
      "Escape tuning requires a bounded release path and positive path dimensions.",
    );
  }
  return tuning;
}

function quadraticBezierPoint(start, control, end, progress) {
  const inverse = 1 - progress;
  return start.map(
    (value, index) =>
      inverse * inverse * value +
      2 * inverse * progress * control[index] +
      progress * progress * end[index],
  );
}

export function sampleLotusPetalEscapePoint({
  sourcePosition,
  basis,
  profile,
  pathProgress,
  tuning,
}) {
  assertFiniteTuple(sourcePosition, 3, "sourcePosition");
  [
    ["edgeDirection", basis?.edgeDirection],
    ["curveDirection", basis?.curveDirection],
    ["depthDirection", basis?.depthDirection],
  ].forEach(([label, value]) => {
    assertFiniteTuple(value, 3, `escapeBasis.${label}`);
  });
  [
    "distanceScale",
    "curveScale",
    "depthScale",
    "laneOffset",
  ].forEach((key) => {
    if (!Number.isFinite(profile?.[key])) {
      throw new TypeError(
        `Escape profile "${key}" must be finite.`,
      );
    }
  });

  const boundedPathProgress =
    clampLotusPetalTransitionProgress(pathProgress);
  const resolvedTuning = resolveEscapeTuning(tuning);
  const control = addVectors(
    addVectors(
      sourcePosition,
      scaleVector(
        basis.edgeDirection,
        resolvedTuning.controlAdvance,
      ),
    ),
    scaleVector(
      basis.curveDirection,
      resolvedTuning.controlBend * profile.curveScale +
        profile.laneOffset,
    ),
  );
  const end = addVectors(
    addVectors(
      addVectors(
        sourcePosition,
        scaleVector(
          basis.edgeDirection,
          resolvedTuning.distance * profile.distanceScale,
        ),
      ),
      scaleVector(
        basis.curveDirection,
        resolvedTuning.endBend + profile.laneOffset * 0.5,
      ),
    ),
    scaleVector(
      basis.depthDirection,
      resolvedTuning.depthLift * profile.depthScale,
    ),
  );
  const position = quadraticBezierPoint(
    sourcePosition,
    control,
    end,
    boundedPathProgress,
  );
  const laneEnvelope = Math.sin(
    boundedPathProgress * Math.PI,
  );
  basis.curveDirection.forEach((value, index) => {
    position[index] +=
      value * profile.laneOffset * laneEnvelope;
  });

  return Object.freeze({
    position: Object.freeze(position),
    control: Object.freeze(control),
    end: Object.freeze(end),
    pathProgress: boundedPathProgress,
  });
}

export function sampleLotusPetalEscapeTransit({
  sourcePosition,
  basis,
  profile,
  releaseDelay,
  releaseProgress,
  escapeProgress,
  tuning,
}) {
  assertFiniteTuple(sourcePosition, 3, "sourcePosition");
  const boundedReleaseDelay =
    clampLotusPetalTransitionProgress(releaseDelay);
  const boundedReleaseProgress =
    clampLotusPetalTransitionProgress(releaseProgress);
  const boundedEscapeProgress =
    clampLotusPetalTransitionProgress(escapeProgress);
  const resolvedTuning = resolveEscapeTuning(tuning);
  const entryStart = Math.min(
    clampLotusPetalTransitionProgress(
      boundedReleaseDelay * resolvedTuning.entryStagger +
        profile.streamOffset,
    ),
    Math.max(0, 1 - resolvedTuning.entryWindow),
  );
  const entryProgress = smoothstepUnit(
    (boundedEscapeProgress - entryStart) /
      resolvedTuning.entryWindow,
  );
  const releasePathProgress =
    boundedReleaseProgress *
    resolvedTuning.releasePathPortion;
  const pathProgress = clampLotusPetalTransitionProgress(
    (
      releasePathProgress +
      (1 - releasePathProgress) * entryProgress
    ) * boundedReleaseProgress,
  );
  const point = sampleLotusPetalEscapePoint({
    sourcePosition,
    basis,
    profile,
    pathProgress,
    tuning: resolvedTuning,
  });

  return Object.freeze({
    position: point.position,
    point,
    entryProgress,
    pathProgress,
  });
}

export function sampleLotusFragmentFloodTransform(progress) {
  const boundedProgress =
    clampLotusPetalTransitionProgress(progress);
  const tuning = LOTUS_PETAL_TRANSITION_DEFAULTS.flood;
  return Object.freeze({
    xPercent:
      tuning.startXPercent +
      (tuning.endXPercent - tuning.startXPercent) *
        boundedProgress,
    yPercent:
      tuning.startYPercent +
      (tuning.endYPercent - tuning.startYPercent) *
        boundedProgress,
  });
}

export function createLotusPetalTransitionState({
  transitionId,
  selectionSnapshot,
  sourceCapture,
  progress,
}) {
  if (
    typeof transitionId !== "string" ||
    transitionId.length === 0
  ) {
    throw new TypeError(
      "A petal transition requires a non-empty transition ID.",
    );
  }

  const immutableSelection =
    freezeSelectionSnapshot(selectionSnapshot);
  const immutableSource = freezeSourceCapture(
    sourceCapture,
    immutableSelection.destinationId,
  );

  return Object.freeze({
    transitionId,
    phase: LOTUS_PETAL_TRANSITION_PHASES[0],
    selectionSnapshot: immutableSelection,
    sourceCapture: immutableSource,
    progress:
      progress ??
      createLotusPetalTransitionProgress(),
    documentAssembly: createLotusDocumentAssemblyOwner(),
    cleaned: false,
  });
}

export function captureLotusPetalTransition(
  activeTransitionState,
  transitionInput,
) {
  if (
    activeTransitionState &&
    activeTransitionState.cleaned !== true
  ) {
    return Object.freeze({
      accepted: false,
      state: activeTransitionState,
    });
  }

  return Object.freeze({
    accepted: true,
    state: createLotusPetalTransitionState(transitionInput),
  });
}

export function cleanupLotusPetalTransitionState(
  transitionState,
) {
  if (!transitionState || transitionState.cleaned === true) {
    return Object.freeze({
      changed: false,
      state: transitionState ?? null,
    });
  }

  return Object.freeze({
    changed: true,
    state: Object.freeze({
      ...transitionState,
      cleaned: true,
    }),
  });
}

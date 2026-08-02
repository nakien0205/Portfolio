export const LOTUS_DOCUMENT_ASSEMBLY_PHASE = Object.freeze({
  READY: "assemble-ready",
  ATTRACTING: "cursor-attracting",
  PLACING: "cursor-placing",
  LOOSE_FADING: "loose-fading",
  PAUSED: "assembly-paused",
  KEYBOARD_SWEEPING: "keyboard-sweeping",
  DOCUMENT_READY: "document-ready",
});

export const LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS = Object.freeze({
  pageWidth: 612,
  pageHeight: 792,
  pageAspect: 612 / 792,
  readerMaximumWidth: 980,
  readerVerticalClearance: 64,
  activationPadding: 96,
  activationPaddingMinimum: 72,
  activationPaddingMaximum: 128,
  fullSwipeThreshold: 0.7,
  fullSwipeThresholdMinimum: 0.65,
  fullSwipeThresholdMaximum: 0.8,
  reversalThresholdPixels: 12,
  looseFadeSeconds: 0.65,
  looseFadeMinimumSeconds: 0.45,
  looseFadeMaximumSeconds: 0.9,
  virtualSwipeSeconds: 0.72,
  pdfCrossfadeSeconds: 0.22,
  streamCycleSeconds: 1.16,
  actionFillCap: 1 / 3,
});

export const LOTUS_ARTIFACT_LOCK_DRAW_ORDER = Object.freeze([
  "selected",
  "far",
  "middle",
  "foreground",
]);

export const LOTUS_ARTIFACT_LOCK_DRAWS = Object.freeze({
  selected: Object.freeze({
    count: 3200,
    seed: 0x51f15e,
    role: "selected-lead-paper-fragments",
    columns: 64,
    rows: 50,
  }),
  far: Object.freeze({
    count: 3200,
    seed: 0x2f31a7,
    role: "far-paper-fragments",
    columns: 64,
    rows: 50,
  }),
  middle: Object.freeze({
    count: 2400,
    seed: 0x79b4d3,
    role: "middle-paper-fragments",
    columns: 60,
    rows: 40,
  }),
  foreground: Object.freeze({
    count: 800,
    seed: 0xc63de9,
    role: "foreground-paper-fragments",
    columns: 40,
    rows: 20,
  }),
});

const DRAW_LIMIT = 4096;
const TOTAL_LIMIT = 12800;
const PAGE_INSET = 10;
const COMPLETION_EPSILON = 1e-9;
const EDGE_NAMES = Object.freeze(["top", "right", "bottom", "left"]);

export function clampLotusDocumentAssemblyProgress(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.min(1, value));
}

function hashSample(seed, instanceIndex, channel) {
  let value =
    (seed ^
      Math.imul(instanceIndex + 1, 0x9e3779b1) ^
      Math.imul(channel + 1, 0x85ebca6b)) >>>
    0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  value = (value ^ (value >>> 16)) >>> 0;
  return value / 4294967296;
}

function requireDraw(draw) {
  const config = LOTUS_ARTIFACT_LOCK_DRAWS[draw];
  if (!config) {
    throw new RangeError(`Unknown artifact-lock draw "${draw}".`);
  }
  return config;
}

function requireInstance(draw, instanceIndex) {
  const config = requireDraw(draw);
  if (
    !Number.isInteger(instanceIndex) ||
    instanceIndex < 0 ||
    instanceIndex >= config.count
  ) {
    throw new RangeError(
      `Artifact-lock instance index must be between 0 and ${config.count - 1} for draw "${draw}".`,
    );
  }
  return config;
}

export function createLotusCursorAttractionOrigin({
  draw,
  instanceIndex,
  aspect = 16 / 9,
}) {
  const config = requireInstance(draw, instanceIndex);
  if (!Number.isFinite(aspect) || aspect <= 0) {
    throw new TypeError("Cursor-attraction aspect must be positive.");
  }

  const edgeIndex = instanceIndex % EDGE_NAMES.length;
  const along = hashSample(config.seed, instanceIndex, 0) * 2 - 1;
  const margin = 1.08 + hashSample(config.seed, instanceIndex, 1) * 0.18;
  const origin =
    edgeIndex === 0
      ? [along * aspect, margin]
      : edgeIndex === 1
        ? [margin * aspect, along]
        : edgeIndex === 2
          ? [along * aspect, -margin]
          : [-margin * aspect, along];

  return Object.freeze({
    edge: EDGE_NAMES[edgeIndex],
    edgeIndex,
    normalized: Object.freeze(origin),
  });
}

export function sampleLotusStraightCursorPath({
  origin,
  cursor,
  progress,
}) {
  if (
    !Array.isArray(origin) ||
    !Array.isArray(cursor) ||
    origin.length < 2 ||
    cursor.length < 2 ||
    !origin.slice(0, 2).every(Number.isFinite) ||
    !cursor.slice(0, 2).every(Number.isFinite)
  ) {
    throw new TypeError("Straight cursor paths require finite points.");
  }
  const bounded = clampLotusDocumentAssemblyProgress(progress);
  return Object.freeze([
    origin[0] + (cursor[0] - origin[0]) * bounded,
    origin[1] + (cursor[1] - origin[1]) * bounded,
  ]);
}

export function createLotusArtifactLockDestination({
  draw,
  instanceIndex,
}) {
  const config = requireInstance(draw, instanceIndex);

  const sample = (channel) =>
    hashSample(config.seed, instanceIndex, channel);
  const column = instanceIndex % config.columns;
  const row = Math.floor(instanceIndex / config.columns);
  const usableWidth =
    LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.pageWidth - PAGE_INSET * 2;
  const usableHeight =
    LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.pageHeight - PAGE_INSET * 2;
  const point = [
    PAGE_INSET +
      ((column + 0.5 + (sample(2) - 0.5) * 0.62) /
        config.columns) *
        usableWidth,
    PAGE_INSET +
      ((row + 0.5 + (sample(3) - 0.5) * 0.62) /
        config.rows) *
        usableHeight,
  ];

  const boundedPoint = [
    Math.max(
      0,
      Math.min(
        LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.pageWidth,
        point[0],
      ),
    ),
    Math.max(
      0,
      Math.min(
        LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.pageHeight,
        point[1],
      ),
    ),
  ];
  const normalized = [
    (boundedPoint[0] /
        LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.pageWidth) *
        2 -
      1,
    1 -
      (boundedPoint[1] /
        LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.pageHeight) *
        2,
  ];
  const edgeOrigin = createLotusCursorAttractionOrigin({
    draw,
    instanceIndex,
  });

  return Object.freeze({
    id: `${draw}-${instanceIndex}`,
    draw,
    instanceIndex,
    role: config.role,
    point: Object.freeze(boundedPoint),
    normalized: Object.freeze(normalized),
    edge: edgeOrigin.edge,
    edgeIndex: edgeOrigin.edgeIndex,
    edgeOrigin: edgeOrigin.normalized,
    cohort: instanceIndex % 3,
    pathRankX: clampLotusDocumentAssemblyProgress(
      (normalized[0] + 1) / 2,
    ),
    pathRankY: clampLotusDocumentAssemblyProgress(
      (1 - normalized[1]) / 2,
    ),
    streamDelay: sample(7),
    streamSpeed: 0.82 + sample(8) * 0.46,
    depth: sample(4),
    rotation: (sample(5) * 2 - 1) * Math.PI,
    scale: 0.72 + sample(6) * 0.58,
  });
}

export function createLotusArtifactLockBudget(
  requestedCounts = {},
) {
  const drawCounts = Object.fromEntries(
    LOTUS_ARTIFACT_LOCK_DRAW_ORDER.map((draw) => {
      const requested =
        requestedCounts[draw] ??
        LOTUS_ARTIFACT_LOCK_DRAWS[draw].count;
      if (
        !Number.isInteger(requested) ||
        requested < 1 ||
        requested > DRAW_LIMIT
      ) {
        throw new RangeError(
          `Artifact-lock draw "${draw}" must contain between 1 and ${DRAW_LIMIT} fragments.`,
        );
      }
      return [draw, requested];
    }),
  );
  const totalCount = Object.values(drawCounts).reduce(
    (total, count) => total + count,
    0,
  );
  if (totalCount > TOTAL_LIMIT) {
    throw new RangeError(
      `Artifact-lock fragments cannot exceed ${TOTAL_LIMIT}.`,
    );
  }

  return Object.freeze({
    drawCounts: Object.freeze(drawCounts),
    drawCount: LOTUS_ARTIFACT_LOCK_DRAW_ORDER.length,
    totalCount,
    perDrawLimit: DRAW_LIMIT,
    totalLimit: TOTAL_LIMIT,
  });
}

export function createLotusArtifactLockIdentityChecksum() {
  let checksum = 0x811c9dc5;
  LOTUS_ARTIFACT_LOCK_DRAW_ORDER.forEach((draw) => {
    const config = LOTUS_ARTIFACT_LOCK_DRAWS[draw];
    for (let index = 0; index < config.count; index += 1) {
      const destination = createLotusArtifactLockDestination({
        draw,
        instanceIndex: index,
      });
      const values = [
        index,
        Math.round(destination.point[0] * 1000),
        Math.round(destination.point[1] * 1000),
      ];
      values.forEach((value) => {
        checksum ^= value >>> 0;
        checksum = Math.imul(checksum, 0x01000193) >>> 0;
      });
    }
  });
  return checksum.toString(16).padStart(8, "0");
}

function pointIsFinite(point) {
  return (
    point &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y)
  );
}

export function createLotusDocumentActivationArea({
  pageRect,
  padding = LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.activationPadding,
}) {
  if (!pageRect || typeof pageRect !== "object") {
    throw new TypeError("Document activation requires a page rectangle.");
  }
  if (
    !Number.isFinite(padding) ||
    padding <
      LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.activationPaddingMinimum ||
    padding >
      LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.activationPaddingMaximum
  ) {
    throw new RangeError(
      "Document activation padding must stay between 72 and 128 pixels.",
    );
  }
  const left = Number(pageRect.left);
  const top = Number(pageRect.top);
  const right = Number(pageRect.right);
  const bottom = Number(pageRect.bottom);
  if (![left, top, right, bottom].every(Number.isFinite)) {
    throw new TypeError("Document activation bounds must be finite.");
  }
  if (right <= left || bottom <= top) {
    throw new RangeError("Document activation bounds must have positive size.");
  }

  return Object.freeze({
    left: left - padding,
    top: top - padding,
    right: right + padding,
    bottom: bottom + padding,
    width: right - left + padding * 2,
    height: bottom - top + padding * 2,
    padding,
  });
}

export function isPointInLotusDocumentActivationArea(point, area) {
  return (
    pointIsFinite(point) &&
    area &&
    point.x >= area.left &&
    point.x <= area.right &&
    point.y >= area.top &&
    point.y <= area.bottom
  );
}

function cohortProgressFromTotal(progress) {
  const scaled = clampLotusDocumentAssemblyProgress(progress) * 3;
  return [
    clampLotusDocumentAssemblyProgress(scaled),
    clampLotusDocumentAssemblyProgress(scaled - 1),
    clampLotusDocumentAssemblyProgress(scaled - 2),
  ];
}

export function getLotusDocumentLockedProgress(owner) {
  if (!owner || !Array.isArray(owner.cohortProgress)) {
    return 0;
  }
  return clampLotusDocumentAssemblyProgress(
    owner.cohortProgress.reduce(
      (total, value) =>
        total + clampLotusDocumentAssemblyProgress(value),
      0,
    ) / 3,
  );
}

function syncLockedProgress(owner) {
  owner.documentAssemblyProgress = getLotusDocumentLockedProgress(owner);
  if (owner.documentAssemblyProgress >= 1 - COMPLETION_EPSILON) {
    owner.cohortProgress = owner.cohortProgress.map((value) =>
      value >= 1 - COMPLETION_EPSILON ? 1 : value,
    );
    owner.documentAssemblyProgress = getLotusDocumentLockedProgress(owner);
  }
  owner.locked = owner.documentAssemblyProgress >= 1 - COMPLETION_EPSILON;
  if (owner.locked) {
    owner.documentAssemblyProgress = 1;
  }
  return owner.documentAssemblyProgress;
}

export function createLotusDocumentAssemblyOwner(initialProgress = 0) {
  const cohortProgress = cohortProgressFromTotal(initialProgress);
  const locked = cohortProgress.every((value) => value === 1);
  return {
    documentAssemblyProgress:
      clampLotusDocumentAssemblyProgress(initialProgress),
    cohortProgress,
    cohortAxis: [0, 0, 0],
    cohortDirection: [1, 1, 1],
    phase: locked
      ? LOTUS_DOCUMENT_ASSEMBLY_PHASE.DOCUMENT_READY
      : LOTUS_DOCUMENT_ASSEMBLY_PHASE.READY,
    inputOwner: null,
    held: false,
    cursor: [0, 0],
    cursorInsideActivation: false,
    looseOpacity: 0,
    streamTime: 0,
    handoffProgress: locked ? 1 : 0,
    activeAction: null,
    locked,
    demandRenderActive: false,
    transientStreamsDormant: true,
    actionCount: 0,
    fullSwipeCount: 0,
    keyboardActionCount: 0,
    continuousHoldSwipes: 0,
    completionCallbackCount: 0,
  };
}

function applyPersistentContribution(
  owner,
  cohort,
  contribution,
  axis,
  direction,
) {
  const available = Math.max(0, 1 - owner.cohortProgress[cohort]);
  if (available <= 0) {
    return syncLockedProgress(owner);
  }
  const applied = Math.min(available, Math.max(0, contribution) * 3);
  if (owner.cohortProgress[cohort] <= 0) {
    owner.cohortAxis[cohort] = axis === "y" ? 1 : 0;
    owner.cohortDirection[cohort] = direction < 0 ? -1 : 1;
  }
  owner.cohortProgress[cohort] += applied;
  if (
    owner.cohortProgress[cohort] >=
    1 - COMPLETION_EPSILON
  ) {
    owner.cohortProgress[cohort] = 1;
  }
  return syncLockedProgress(owner);
}

export function createLotusDocumentSwipeAction({
  owner,
  start,
  activationArea,
  inputOwner = "pointer",
}) {
  if (!owner || typeof owner !== "object" || !pointIsFinite(start)) {
    throw new TypeError("Document swipes require an owner and finite start point.");
  }
  const inside = isPointInLotusDocumentActivationArea(
    start,
    activationArea,
  );
  const firstIncompleteCohort = owner.cohortProgress.findIndex(
    (progress) => progress < 1 - COMPLETION_EPSILON,
  );
  const action = {
    inputOwner,
    start: { x: start.x, y: start.y },
    current: { x: start.x, y: start.y },
    activationArea,
    cohort: firstIncompleteCohort < 0 ? 2 : firstIncompleteCohort,
    inside,
    axis: null,
    direction: 1,
    normalizedTravel: 0,
    contribution: 0,
    fullSwipe: false,
    finalized: false,
  };
  owner.activeAction = action;
  return action;
}

export function advanceLotusDocumentSwipe({ owner, action, point }) {
  if (
    !owner ||
    !action ||
    action.finalized ||
    !pointIsFinite(point)
  ) {
    throw new TypeError("Cannot advance an invalid document swipe.");
  }
  const inside = isPointInLotusDocumentActivationArea(
    point,
    action.activationArea,
  );
  action.inside = inside;
  owner.cursorInsideActivation = inside;
  if (!inside) {
    owner.phase = LOTUS_DOCUMENT_ASSEMBLY_PHASE.ATTRACTING;
    return Object.freeze({
      changed: false,
      contribution: action.contribution,
      lockedProgress: getLotusDocumentLockedProgress(owner),
      fullSwipe: action.fullSwipe,
      inside: false,
    });
  }

  action.current = { x: point.x, y: point.y };
  const deltaX = point.x - action.start.x;
  const deltaY = point.y - action.start.y;
  if (action.axis === null) {
    if (
      Math.max(Math.abs(deltaX), Math.abs(deltaY)) <
      LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.reversalThresholdPixels
    ) {
      return Object.freeze({
        changed: false,
        contribution: action.contribution,
        lockedProgress: getLotusDocumentLockedProgress(owner),
        fullSwipe: false,
        inside: true,
      });
    }
    action.axis = Math.abs(deltaX) >= Math.abs(deltaY) ? "x" : "y";
    action.direction =
      (action.axis === "x" ? deltaX : deltaY) < 0 ? -1 : 1;
  }

  const dominantDelta = action.axis === "x" ? deltaX : deltaY;
  const axisSpan =
    action.axis === "x"
      ? action.activationArea.width
      : action.activationArea.height;
  const normalizedTravel = Math.abs(dominantDelta) / axisSpan;
  const targetContribution =
    LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.actionFillCap *
    clampLotusDocumentAssemblyProgress(
      normalizedTravel /
        LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.fullSwipeThreshold,
    );
  const contributionDelta = Math.max(
    0,
    targetContribution - action.contribution,
  );
  action.normalizedTravel = Math.max(
    action.normalizedTravel,
    normalizedTravel,
  );
  action.fullSwipe =
    action.normalizedTravel >=
    LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.fullSwipeThreshold;
  action.contribution += contributionDelta;
  if (contributionDelta > 0) {
    applyPersistentContribution(
      owner,
      action.cohort,
      contributionDelta,
      action.axis,
      action.direction,
    );
  }
  owner.phase = LOTUS_DOCUMENT_ASSEMBLY_PHASE.PLACING;

  return Object.freeze({
    changed: contributionDelta > 0,
    contribution: action.contribution,
    contributionDelta,
    lockedProgress: getLotusDocumentLockedProgress(owner),
    fullSwipe: action.fullSwipe,
    inside: true,
  });
}

export function finishLotusDocumentSwipe({ owner, action }) {
  if (!owner || !action || action.finalized) {
    return false;
  }
  action.finalized = true;
  if (action.contribution > 0) {
    owner.actionCount += 1;
    if (action.fullSwipe) {
      owner.fullSwipeCount += 1;
    }
    if (action.inputOwner === "Space" || action.inputOwner === "Enter") {
      owner.keyboardActionCount += 1;
    }
  }
  if (owner.activeAction === action) {
    owner.activeAction = null;
  }
  syncLockedProgress(owner);
  return true;
}

export function createLotusVirtualSwipe(owner, activationArea) {
  const leftToRight = owner.keyboardActionCount % 2 === 0;
  const inset = activationArea.width * 0.1;
  const y = activationArea.top + activationArea.height * 0.5;
  return Object.freeze({
    start: Object.freeze({
      x: leftToRight
        ? activationArea.left + inset
        : activationArea.right - inset,
      y,
    }),
    end: Object.freeze({
      x: leftToRight
        ? activationArea.right - inset
        : activationArea.left + inset,
      y,
    }),
  });
}

export function advanceLotusLooseFragmentFade({
  opacity,
  deltaSeconds,
  durationSeconds = LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.looseFadeSeconds,
}) {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
    throw new TypeError("Loose-fragment fade delta must be non-negative.");
  }
  if (
    !Number.isFinite(durationSeconds) ||
    durationSeconds <
      LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.looseFadeMinimumSeconds ||
    durationSeconds >
      LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.looseFadeMaximumSeconds
  ) {
    throw new RangeError(
      "Loose-fragment fade must stay between 0.45 and 0.9 seconds.",
    );
  }
  const previousOpacity = clampLotusDocumentAssemblyProgress(opacity);
  const nextOpacity = clampLotusDocumentAssemblyProgress(
    previousOpacity - deltaSeconds / durationSeconds,
  );
  return Object.freeze({
    previousOpacity,
    opacity: nextOpacity,
    dormant: nextOpacity === 0,
  });
}

function phaseEightProgressIsComplete(progress) {
  const keys = [
    "petalCaptureProgress",
    "petalDissolveProgress",
    "petalEscapeProgress",
    "petalFloodProgress",
    "petalCoverProgress",
    "petalFinishProgress",
  ];
  return (
    progress &&
    keys.every(
      (key) =>
        clampLotusDocumentAssemblyProgress(progress[key]) === 1,
    )
  );
}

export function canPublishLotusDocumentReady({
  documentAssemblyProgress,
  phaseEightProgress,
  drawVisibility,
  transientStreamsDormant,
}) {
  return (
    clampLotusDocumentAssemblyProgress(
      documentAssemblyProgress,
    ) === 1 &&
    phaseEightProgressIsComplete(phaseEightProgress) &&
    transientStreamsDormant === true &&
    LOTUS_ARTIFACT_LOCK_DRAW_ORDER.every(
      (draw) => drawVisibility?.[draw] === false,
    )
  );
}

export function createLotusDocumentAssemblySnapshot({
  owner,
  phaseEightProgress,
  drawVisibility,
}) {
  if (!owner || typeof owner !== "object") {
    throw new TypeError(
      "Document assembly snapshot requires an owner.",
    );
  }
  const progress = clampLotusDocumentAssemblyProgress(
    owner.documentAssemblyProgress,
  );
  const locked =
    owner.locked === true &&
    canPublishLotusDocumentReady({
      documentAssemblyProgress: progress,
      phaseEightProgress,
      drawVisibility,
      transientStreamsDormant:
        owner.transientStreamsDormant === true,
    });

  return Object.freeze({
    phase: locked
      ? LOTUS_DOCUMENT_ASSEMBLY_PHASE.DOCUMENT_READY
      : owner.phase ?? LOTUS_DOCUMENT_ASSEMBLY_PHASE.READY,
    documentAssemblyProgress: progress,
    cohortProgress: Object.freeze([...owner.cohortProgress]),
    inputOwner: owner.inputOwner ?? null,
    held: owner.held === true,
    cursorInsideActivation:
      owner.cursorInsideActivation === true,
    looseOpacity: clampLotusDocumentAssemblyProgress(
      owner.looseOpacity,
    ),
    locked,
    demandRenderActive:
      owner.demandRenderActive === true && !locked,
    transientStreamsDormant:
      owner.transientStreamsDormant === true,
    actionCount: owner.actionCount ?? 0,
    fullSwipeCount: owner.fullSwipeCount ?? 0,
    keyboardActionCount: owner.keyboardActionCount ?? 0,
    completionCallbackCount:
      Number.isInteger(owner.completionCallbackCount) &&
      owner.completionCallbackCount >= 0
        ? owner.completionCallbackCount
        : 0,
  });
}

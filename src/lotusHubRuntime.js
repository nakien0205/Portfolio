export const LOTUS_DESTINATION_FAILURE = Object.freeze({
  INVALID_COLLECTION: "invalid-destination-collection",
  INVALID_DESTINATION: "invalid-destination",
  EMPTY_COLLECTION: "empty-destination-collection",
});

export const LOTUS_DESTINATION_ISSUE = Object.freeze({
  ENTRY: "entry-must-be-an-object",
  AVAILABILITY: "available-must-be-boolean",
  ID: "id-must-be-a-stable-string",
  DUPLICATE_ID: "id-must-be-unique",
  CHAPTER_REF: "chapter-ref-must-be-approved",
});

const EMPTY_DESTINATIONS = Object.freeze([]);
const EMPTY_ISSUES = Object.freeze([]);

export const LOTUS_HUB_LAYOUT = Object.freeze({
  baseCenterRadius: 0.18,
  closedPetalRotationRadians: 0.08,
  openPetalRotationRadians: 1.12,
  petalLength: 1.72,
  petalHalfWidth: 0.62,
  petalTipCurl: 0.18,
  minimumPetalScale: 0.62,
  referenceAngularStepRadians: Math.PI / 3,
  referenceCameraFitRadius: 1.9,
  petalClearance: 1.08,
  clearanceSamples: 24,
  cameraFitMargin: 1.08,
});

export const LOTUS_HUB_ARROW_KEYS = Object.freeze([
  "ArrowUp",
  "ArrowRight",
  "ArrowDown",
  "ArrowLeft",
]);

export const LOTUS_HUB_PETAL_LABEL = Object.freeze({
  AVAILABLE: "Lotus petal, available",
  RETRIEVED: "Lotus petal, retrieved",
  OPENING: "Lotus petal, opening",
});

export const LOTUS_HUB_RETRIEVAL_ANNOUNCEMENT = Object.freeze({
  RETRIEVED: "Petal retrieved. Choose any petal.",
  REVISITED: "Petal revisited. Choose any petal.",
});

const LOTUS_HUB_ARROW_DIRECTIONS = Object.freeze({
  ArrowUp: Object.freeze([0, 1]),
  ArrowRight: Object.freeze([1, 0]),
  ArrowDown: Object.freeze([0, -1]),
  ArrowLeft: Object.freeze([-1, 0]),
});

function freezeIssues(issues) {
  return Object.freeze(
    issues.map((issue) => Object.freeze({ ...issue })),
  );
}

function createFailure(reason, issues = EMPTY_ISSUES) {
  return Object.freeze({
    ok: false,
    reason,
    destinations: EMPTY_DESTINATIONS,
    issues: issues === EMPTY_ISSUES ? issues : freezeIssues(issues),
  });
}

function createApprovedChapterRefSet(approvedChapterRefs) {
  if (
    !Array.isArray(approvedChapterRefs) &&
    !(approvedChapterRefs instanceof Set)
  ) {
    return new Set();
  }

  return new Set(
    [...approvedChapterRefs].filter(
      (chapterRef) =>
        typeof chapterRef === "string" &&
        chapterRef.length > 0 &&
        chapterRef === chapterRef.trim(),
    ),
  );
}

function isStableInternalId(id) {
  return (
    typeof id === "string" &&
    id.length > 0 &&
    id === id.trim()
  );
}

function isApprovedInternalChapterRef(chapterRef, approvedChapterRefs) {
  if (
    typeof chapterRef !== "string" ||
    chapterRef.length === 0 ||
    chapterRef !== chapterRef.trim()
  ) {
    return false;
  }

  const looksLikePublicLocation =
    chapterRef.startsWith("#") ||
    chapterRef.startsWith("/") ||
    /^[a-z][a-z\d+.-]*:/i.test(chapterRef);

  return (
    !looksLikePublicLocation && approvedChapterRefs.has(chapterRef)
  );
}

export function createLotusDestinationModel(
  rawDestinations,
  approvedChapterRefs = EMPTY_DESTINATIONS,
) {
  if (!Array.isArray(rawDestinations)) {
    return createFailure(LOTUS_DESTINATION_FAILURE.INVALID_COLLECTION);
  }

  const approvedRefSet = createApprovedChapterRefSet(approvedChapterRefs);
  const issues = [];
  const seenIds = new Set();
  const destinations = [];

  rawDestinations.forEach((destination, index) => {
    if (
      destination === null ||
      typeof destination !== "object" ||
      Array.isArray(destination)
    ) {
      issues.push({
        index,
        field: null,
        code: LOTUS_DESTINATION_ISSUE.ENTRY,
      });
      return;
    }

    if (typeof destination.available !== "boolean") {
      issues.push({
        index,
        field: "available",
        code: LOTUS_DESTINATION_ISSUE.AVAILABILITY,
      });
      return;
    }

    if (!destination.available) {
      return;
    }

    let valid = true;

    if (!isStableInternalId(destination.id)) {
      issues.push({
        index,
        field: "id",
        code: LOTUS_DESTINATION_ISSUE.ID,
      });
      valid = false;
    } else if (seenIds.has(destination.id)) {
      issues.push({
        index,
        field: "id",
        code: LOTUS_DESTINATION_ISSUE.DUPLICATE_ID,
      });
      valid = false;
    } else {
      seenIds.add(destination.id);
    }

    if (
      !isApprovedInternalChapterRef(
        destination.chapterRef,
        approvedRefSet,
      )
    ) {
      issues.push({
        index,
        field: "chapterRef",
        code: LOTUS_DESTINATION_ISSUE.CHAPTER_REF,
      });
      valid = false;
    }

    if (valid) {
      destinations.push(
        Object.freeze({
          id: destination.id,
          chapterRef: destination.chapterRef,
        }),
      );
    }
  });

  if (issues.length > 0) {
    return createFailure(
      LOTUS_DESTINATION_FAILURE.INVALID_DESTINATION,
      issues,
    );
  }

  if (destinations.length === 0) {
    return createFailure(LOTUS_DESTINATION_FAILURE.EMPTY_COLLECTION);
  }

  return Object.freeze({
    ok: true,
    reason: null,
    destinations: Object.freeze(destinations),
    issues: EMPTY_ISSUES,
  });
}

export function selectLotusDestination(model, destinationId) {
  if (!model?.ok || !isStableInternalId(destinationId)) {
    return null;
  }

  return (
    model.destinations.find(
      (destination) => destination.id === destinationId,
    ) ?? null
  );
}

export function createLotusHubSelectionSnapshot(
  model,
  destinationId,
  retrievedIds = null,
) {
  const destination = selectLotusDestination(model, destinationId);
  if (!destination) {
    return null;
  }

  return Object.freeze({
    destinationId: destination.id,
    chapterRef: destination.chapterRef,
    revisit:
      retrievedIds instanceof Set && retrievedIds.has(destination.id),
  });
}

export function normalizeLotusHubRetrievedIds(
  model,
  candidateIds = EMPTY_DESTINATIONS,
) {
  if (!model?.ok) {
    return EMPTY_DESTINATIONS;
  }

  const candidateSet = new Set(
    Array.isArray(candidateIds) || candidateIds instanceof Set
      ? candidateIds
      : EMPTY_DESTINATIONS,
  );

  return Object.freeze(
    model.destinations
      .filter((destination) => candidateSet.has(destination.id))
      .map((destination) => destination.id),
  );
}

export function getLotusHubPetalLabel(
  destinationId,
  retrievedIds,
  selectedId = null,
) {
  if (destinationId === selectedId) {
    return LOTUS_HUB_PETAL_LABEL.OPENING;
  }

  return retrievedIds instanceof Set && retrievedIds.has(destinationId)
    ? LOTUS_HUB_PETAL_LABEL.RETRIEVED
    : LOTUS_HUB_PETAL_LABEL.AVAILABLE;
}

export function createLotusHubReturnResult(
  model,
  retrievedIds,
  destinationId,
) {
  const destination = selectLotusDestination(model, destinationId);
  if (!destination) {
    return null;
  }

  const currentIds = normalizeLotusHubRetrievedIds(
    model,
    retrievedIds,
  );
  const currentSet = new Set(currentIds);
  const revisited = currentSet.has(destination.id);
  currentSet.add(destination.id);

  return Object.freeze({
    destinationId: destination.id,
    retrievedIds: normalizeLotusHubRetrievedIds(model, currentSet),
    announcement: revisited
      ? LOTUS_HUB_RETRIEVAL_ANNOUNCEMENT.REVISITED
      : LOTUS_HUB_RETRIEVAL_ANNOUNCEMENT.RETRIEVED,
    revisited,
  });
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function freezeVector(x, y, z) {
  return Object.freeze([x, y, z]);
}

export function createLotusHubLayout(destinations) {
  if (!Array.isArray(destinations) || destinations.length === 0) {
    return null;
  }

  const destinationIds = destinations.map(
    (destination) => destination?.id,
  );
  const hasInvalidIdentity =
    destinationIds.some((id) => !isStableInternalId(id)) ||
    new Set(destinationIds).size !== destinationIds.length;
  if (hasInvalidIdentity) {
    return null;
  }

  const petalCount = destinations.length;
  const angularStepRadians = (Math.PI * 2) / petalCount;
  const firstPetalAngleRadians =
    Math.PI -
    angularStepRadians / 2 -
    angularStepRadians * Math.floor(petalCount / 2);
  const petalScale = clamp(
    angularStepRadians /
      LOTUS_HUB_LAYOUT.referenceAngularStepRadians,
    LOTUS_HUB_LAYOUT.minimumPetalScale,
    1,
  );
  const sectorHalfAngle = Math.min(
    angularStepRadians / 2,
    Math.PI / 2 - Number.EPSILON * 4,
  );
  let requiredCenterRadius = 0;
  for (
    let sample = 1;
    sample < LOTUS_HUB_LAYOUT.clearanceSamples;
    sample += 1
  ) {
    const progress = sample / LOTUS_HUB_LAYOUT.clearanceSamples;
    const halfWidth =
      Math.pow(Math.sin(Math.PI * progress), 0.72) *
      LOTUS_HUB_LAYOUT.petalHalfWidth *
      petalScale;
    const projectedDistance =
      progress *
      LOTUS_HUB_LAYOUT.petalLength *
      Math.sin(LOTUS_HUB_LAYOUT.openPetalRotationRadians) *
      petalScale;
    const clearanceRadius =
      (halfWidth * LOTUS_HUB_LAYOUT.petalClearance) /
        Math.tan(sectorHalfAngle) -
      projectedDistance;
    requiredCenterRadius = Math.max(
      requiredCenterRadius,
      clearanceRadius,
    );
  }
  const centerRadius = Math.max(
    LOTUS_HUB_LAYOUT.baseCenterRadius,
    requiredCenterRadius,
  );
  const projectedPetalLength =
    (LOTUS_HUB_LAYOUT.petalLength *
      Math.sin(LOTUS_HUB_LAYOUT.openPetalRotationRadians) +
      LOTUS_HUB_LAYOUT.petalTipCurl *
        Math.cos(LOTUS_HUB_LAYOUT.openPetalRotationRadians)) *
    petalScale;
  const cameraFitRadius =
    centerRadius +
    projectedPetalLength +
    LOTUS_HUB_LAYOUT.petalHalfWidth * petalScale * 0.12;
  const cameraDistanceScale = Math.max(
    1,
    (cameraFitRadius * LOTUS_HUB_LAYOUT.cameraFitMargin) /
      LOTUS_HUB_LAYOUT.referenceCameraFitRadius,
  );

  const petals = Object.freeze(
    destinations.map((destination, index) => {
      const angleRadians =
        firstPetalAngleRadians + angularStepRadians * index;

      return Object.freeze({
        id: destination.id,
        angleRadians,
        scale: petalScale,
        closed: Object.freeze({
          position: freezeVector(0, 0, 0),
          rotationX: LOTUS_HUB_LAYOUT.closedPetalRotationRadians,
        }),
        open: Object.freeze({
          position: freezeVector(
            Math.sin(angleRadians) * centerRadius,
            0,
            Math.cos(angleRadians) * centerRadius,
          ),
          rotationX: LOTUS_HUB_LAYOUT.openPetalRotationRadians,
        }),
      });
    }),
  );

  return Object.freeze({
    petalCount,
    angularStepRadians,
    petalScale,
    centerRadius,
    cameraFit: Object.freeze({
      radius: cameraFitRadius,
      distanceScale: cameraDistanceScale,
    }),
    petals,
  });
}

function compareWithTolerance(left, right) {
  return Math.abs(left - right) <= 1e-10 ? 0 : left - right;
}

function chooseDirectionalPoint(points, currentPoint, direction) {
  if (points.length === 1) {
    return currentPoint;
  }

  const candidates = points
    .filter((point) => point.id !== currentPoint.id)
    .map((point) => {
      const deltaX = point.x - currentPoint.x;
      const deltaY = point.y - currentPoint.y;
      const forward =
        deltaX * direction[0] + deltaY * direction[1];
      const perpendicular = Math.abs(
        deltaX * direction[1] - deltaY * direction[0],
      );
      const distance = Math.hypot(deltaX, deltaY);

      return {
        ...point,
        forward,
        perpendicular,
        distance,
        forwardScore: distance + perpendicular * 0.35,
        boundaryProjection:
          point.x * direction[0] + point.y * direction[1],
      };
    });
  const forwardCandidates = candidates.filter(
    (candidate) => candidate.forward > 1e-10,
  );

  if (forwardCandidates.length > 0) {
    forwardCandidates.sort(
      (left, right) =>
        compareWithTolerance(
          left.forwardScore,
          right.forwardScore,
        ) ||
        compareWithTolerance(left.perpendicular, right.perpendicular) ||
        left.index - right.index,
    );
    return forwardCandidates[0];
  }

  candidates.sort(
    (left, right) =>
      compareWithTolerance(
        left.boundaryProjection,
        right.boundaryProjection,
      ) ||
      compareWithTolerance(left.perpendicular, right.perpendicular) ||
      compareWithTolerance(left.distance, right.distance) ||
      left.index - right.index,
  );
  return candidates[0] ?? currentPoint;
}

export function createLotusHubSpatialNeighbors(layout) {
  if (!Array.isArray(layout?.petals) || layout.petals.length === 0) {
    return null;
  }

  const points = layout.petals.map((petal, index) => ({
    id: petal.id,
    index,
    x: Math.sin(petal.angleRadians),
    y: -Math.cos(petal.angleRadians),
  }));
  const neighbors = Object.create(null);

  points.forEach((point) => {
    const directionalNeighbors = {};

    LOTUS_HUB_ARROW_KEYS.forEach((key) => {
      directionalNeighbors[key] = chooseDirectionalPoint(
        points,
        point,
        LOTUS_HUB_ARROW_DIRECTIONS[key],
      ).id;
    });

    neighbors[point.id] = Object.freeze(directionalNeighbors);
  });

  return Object.freeze(neighbors);
}

export function getLotusHubSpatialNeighbor(
  neighbors,
  destinationId,
  key,
) {
  if (!LOTUS_HUB_ARROW_KEYS.includes(key)) {
    return null;
  }

  return neighbors?.[destinationId]?.[key] ?? null;
}

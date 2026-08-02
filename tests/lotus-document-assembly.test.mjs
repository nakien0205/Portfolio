import assert from "node:assert/strict";
import test from "node:test";

import {
  LOTUS_ARTIFACT_LOCK_DRAW_ORDER,
  LOTUS_ARTIFACT_LOCK_DRAWS,
  LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS,
  LOTUS_DOCUMENT_ASSEMBLY_PHASE,
  advanceLotusDocumentSwipe,
  advanceLotusLooseFragmentFade,
  canPublishLotusDocumentReady,
  createLotusArtifactLockBudget,
  createLotusArtifactLockDestination,
  createLotusArtifactLockIdentityChecksum,
  createLotusCursorAttractionOrigin,
  createLotusDocumentActivationArea,
  createLotusDocumentAssemblyOwner,
  createLotusDocumentAssemblySnapshot,
  createLotusDocumentSwipeAction,
  createLotusVirtualSwipe,
  finishLotusDocumentSwipe,
  getLotusDocumentLockedProgress,
  sampleLotusStraightCursorPath,
} from "../src/lotusDocumentAssembly.js";

const completePhaseEightProgress = Object.freeze({
  petalCaptureProgress: 1,
  petalDissolveProgress: 1,
  petalEscapeProgress: 1,
  petalFloodProgress: 1,
  petalCoverProgress: 1,
  petalFinishProgress: 1,
});

const dormantDraws = Object.freeze({
  selected: false,
  far: false,
  middle: false,
  foreground: false,
});

const activationArea = createLotusDocumentActivationArea({
  pageRect: {
    left: 700,
    top: 80,
    right: 1220,
    bottom: 856,
  },
});

function runSwipe(
  owner,
  {
    inputOwner = "pointer",
    start = {
      x: activationArea.left + activationArea.width * 0.1,
      y: activationArea.top + activationArea.height * 0.5,
    },
    end = {
      x: activationArea.right - activationArea.width * 0.1,
      y: activationArea.top + activationArea.height * 0.5,
    },
  } = {},
) {
  const action = createLotusDocumentSwipeAction({
    owner,
    start,
    activationArea,
    inputOwner,
  });
  const result = advanceLotusDocumentSwipe({ owner, action, point: end });
  finishLotusDocumentSwipe({ owner, action });
  return result;
}

test("cursor attraction origins are deterministic and balanced across four edges", () => {
  const edgeCounts = new Map([
    ["top", 0],
    ["right", 0],
    ["bottom", 0],
    ["left", 0],
  ]);
  LOTUS_ARTIFACT_LOCK_DRAW_ORDER.forEach((draw) => {
    const config = LOTUS_ARTIFACT_LOCK_DRAWS[draw];
    for (let index = 0; index < config.count; index += 1) {
      const first = createLotusCursorAttractionOrigin({
        draw,
        instanceIndex: index,
      });
      const second = createLotusCursorAttractionOrigin({
        draw,
        instanceIndex: index,
      });
      assert.deepEqual(first, second);
      assert.equal(first.normalized.every(Number.isFinite), true);
      edgeCounts.set(first.edge, edgeCounts.get(first.edge) + 1);
    }
  });
  assert.deepEqual([...edgeCounts.values()], [2400, 2400, 2400, 2400]);

  const budget = createLotusArtifactLockBudget();
  assert.deepEqual(budget.drawCounts, {
    selected: 3200,
    far: 3200,
    middle: 2400,
    foreground: 800,
  });
  assert.equal(budget.totalCount, 9600);
  assert.equal(budget.drawCount, 4);
  assert.equal(budget.perDrawLimit, 4096);
  assert.equal(budget.totalLimit, 12800);
});

test("straight cursor paths remain finite and never prefill the document", () => {
  const origin = [-1.9, 0.64];
  const cursor = [0.37, -0.21];
  for (const progress of [0, 0.125, 0.5, 0.875, 1]) {
    const point = sampleLotusStraightCursorPath({
      origin,
      cursor,
      progress,
    });
    assert.equal(point.every(Number.isFinite), true);
    const cross =
      (point[0] - origin[0]) * (cursor[1] - origin[1]) -
      (point[1] - origin[1]) * (cursor[0] - origin[0]);
    assert.ok(Math.abs(cross) < 1e-12);
  }

  const owner = createLotusDocumentAssemblyOwner();
  owner.held = true;
  owner.looseOpacity = 1;
  owner.phase = LOTUS_DOCUMENT_ASSEMBLY_PHASE.ATTRACTING;
  assert.equal(getLotusDocumentLockedProgress(owner), 0);
  assert.deepEqual(owner.cohortProgress, [0, 0, 0]);

  const destination = createLotusArtifactLockDestination({
    draw: "middle",
    instanceIndex: 713,
  });
  assert.equal(destination.point.every(Number.isFinite), true);
  assert.ok(destination.point[0] >= 0);
  assert.ok(
    destination.point[0] <= LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.pageWidth,
  );
  assert.ok(destination.point[1] >= 0);
  assert.ok(
    destination.point[1] <= LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.pageHeight,
  );
  assert.equal(
    createLotusArtifactLockIdentityChecksum(),
    createLotusArtifactLockIdentityChecksum(),
  );
});

test("document fill requires at least three bounded swipes", () => {
  const owner = createLotusDocumentAssemblyOwner();
  const contributions = [];
  for (let index = 0; index < 3; index += 1) {
    const result = runSwipe(owner, {
      start:
        index % 2 === 0
          ? {
              x: activationArea.left + activationArea.width * 0.1,
              y: activationArea.top + activationArea.height * 0.5,
            }
          : {
              x: activationArea.right - activationArea.width * 0.1,
              y: activationArea.top + activationArea.height * 0.5,
            },
      end:
        index % 2 === 0
          ? {
              x: activationArea.right - activationArea.width * 0.1,
              y: activationArea.top + activationArea.height * 0.5,
            }
          : {
              x: activationArea.left + activationArea.width * 0.1,
              y: activationArea.top + activationArea.height * 0.5,
            },
    });
    contributions.push(result.contribution);
    assert.ok(
      result.contribution <=
        LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.actionFillCap,
    );
    if (index < 2) {
      assert.ok(getLotusDocumentLockedProgress(owner) < 1);
    }
  }
  assert.deepEqual(contributions, [1 / 3, 1 / 3, 1 / 3]);
  assert.equal(getLotusDocumentLockedProgress(owner), 1);
  assert.equal(owner.fullSwipeCount, 3);

  const shortOwner = createLotusDocumentAssemblyOwner();
  runSwipe(shortOwner, {
    end: {
      x: activationArea.left + activationArea.width * 0.26,
      y: activationArea.top + activationArea.height * 0.5,
    },
  });
  const partialProgress = getLotusDocumentLockedProgress(shortOwner);
  assert.ok(partialProgress > 0 && partialProgress < 1 / 3);

  runSwipe(shortOwner);
  assert.equal(getLotusDocumentLockedProgress(shortOwner), 1 / 3);
  assert.equal(shortOwner.locked, false);

  runSwipe(shortOwner, {
    start: {
      x: activationArea.right - activationArea.width * 0.1,
      y: activationArea.top + activationArea.height * 0.5,
    },
    end: {
      x: activationArea.left + activationArea.width * 0.1,
      y: activationArea.top + activationArea.height * 0.5,
    },
  });
  assert.equal(getLotusDocumentLockedProgress(shortOwner), 2 / 3);
  assert.equal(shortOwner.locked, false);

  runSwipe(shortOwner);
  assert.equal(getLotusDocumentLockedProgress(shortOwner), 1);
  assert.equal(shortOwner.fullSwipeCount, 3);

  const stillOwner = createLotusDocumentAssemblyOwner();
  runSwipe(stillOwner, {
    end: {
      x: activationArea.left + activationArea.width * 0.1,
      y: activationArea.top + activationArea.height * 0.5,
    },
  });
  assert.equal(getLotusDocumentLockedProgress(stillOwner), 0);
});

test("activation exit and release preserve locked fragments while loose fragments fade", () => {
  const owner = createLotusDocumentAssemblyOwner();
  runSwipe(owner);
  const lockedAfterFirstSwipe = getLotusDocumentLockedProgress(owner);
  const cohortsAfterFirstSwipe = [...owner.cohortProgress];
  const axisAfterFirstSwipe = [...owner.cohortAxis];
  const directionAfterFirstSwipe = [...owner.cohortDirection];
  assert.equal(lockedAfterFirstSwipe, 1 / 3);

  const outsideAction = createLotusDocumentSwipeAction({
    owner,
    start: {
      x: activationArea.left + activationArea.width * 0.5,
      y: activationArea.top + activationArea.height * 0.5,
    },
    activationArea,
  });
  const outsideResult = advanceLotusDocumentSwipe({
    owner,
    action: outsideAction,
    point: {
      x: activationArea.right + 240,
      y: activationArea.top + activationArea.height * 0.5,
    },
  });
  finishLotusDocumentSwipe({ owner, action: outsideAction });
  assert.equal(outsideResult.changed, false);
  assert.equal(getLotusDocumentLockedProgress(owner), lockedAfterFirstSwipe);
  assert.deepEqual(owner.cohortProgress, cohortsAfterFirstSwipe);
  assert.deepEqual(owner.cohortAxis, axisAfterFirstSwipe);
  assert.deepEqual(owner.cohortDirection, directionAfterFirstSwipe);

  owner.looseOpacity = 1;
  const halfFade = advanceLotusLooseFragmentFade({
    opacity: owner.looseOpacity,
    deltaSeconds:
      LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.looseFadeSeconds / 2,
  });
  owner.looseOpacity = halfFade.opacity;
  assert.equal(owner.looseOpacity, 0.5);
  assert.equal(getLotusDocumentLockedProgress(owner), lockedAfterFirstSwipe);
  const fullFade = advanceLotusLooseFragmentFade({
    opacity: owner.looseOpacity,
    deltaSeconds:
      LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.looseFadeSeconds / 2,
  });
  owner.looseOpacity = fullFade.opacity;
  owner.transientStreamsDormant = fullFade.dormant;
  assert.equal(fullFade.dormant, true);
  assert.deepEqual(owner.cohortProgress, cohortsAfterFirstSwipe);

  owner.looseOpacity = 1;
  owner.transientStreamsDormant = false;
  runSwipe(owner);
  assert.equal(getLotusDocumentLockedProgress(owner), 2 / 3);
  assert.equal(owner.cohortAxis[0], axisAfterFirstSwipe[0]);
  assert.equal(owner.cohortDirection[0], directionAfterFirstSwipe[0]);
});

test("keyboard actions share persistent one-third fill caps", () => {
  const owner = createLotusDocumentAssemblyOwner();
  for (const inputOwner of ["Space", "Enter", "Space"]) {
    const virtual = createLotusVirtualSwipe(owner, activationArea);
    const action = createLotusDocumentSwipeAction({
      owner,
      inputOwner,
      start: virtual.start,
      activationArea,
    });
    let result = null;
    for (let step = 1; step <= 24; step += 1) {
      result = advanceLotusDocumentSwipe({
        owner,
        action,
        point: {
          x:
            virtual.start.x +
            (virtual.end.x - virtual.start.x) * (step / 24),
          y: virtual.start.y,
        },
      });
    }
    finishLotusDocumentSwipe({ owner, action });
    assert.ok(
      result.contribution <=
        LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.actionFillCap,
    );
  }
  assert.equal(owner.keyboardActionCount, 3);
  assert.equal(owner.fullSwipeCount, 3);
  assert.equal(getLotusDocumentLockedProgress(owner), 1);
  assert.deepEqual(owner.cohortProgress, [1, 1, 1]);
});

test("document-ready requires full locked fill and dormant transient streams", () => {
  assert.equal(
    canPublishLotusDocumentReady({
      documentAssemblyProgress: 0.999,
      phaseEightProgress: completePhaseEightProgress,
      drawVisibility: dormantDraws,
      transientStreamsDormant: true,
    }),
    false,
  );
  assert.equal(
    canPublishLotusDocumentReady({
      documentAssemblyProgress: 1,
      phaseEightProgress: {
        ...completePhaseEightProgress,
        petalFinishProgress: 0.999,
      },
      drawVisibility: dormantDraws,
      transientStreamsDormant: true,
    }),
    false,
  );
  assert.equal(
    canPublishLotusDocumentReady({
      documentAssemblyProgress: 1,
      phaseEightProgress: completePhaseEightProgress,
      drawVisibility: {
        ...dormantDraws,
        foreground: true,
      },
      transientStreamsDormant: true,
    }),
    false,
  );
  assert.equal(
    canPublishLotusDocumentReady({
      documentAssemblyProgress: 1,
      phaseEightProgress: completePhaseEightProgress,
      drawVisibility: dormantDraws,
      transientStreamsDormant: false,
    }),
    false,
  );
  assert.equal(
    canPublishLotusDocumentReady({
      documentAssemblyProgress: 1,
      phaseEightProgress: completePhaseEightProgress,
      drawVisibility: dormantDraws,
      transientStreamsDormant: true,
    }),
    true,
  );

  const owner = createLotusDocumentAssemblyOwner(1);
  owner.transientStreamsDormant = true;
  const snapshot = createLotusDocumentAssemblySnapshot({
    owner,
    phaseEightProgress: completePhaseEightProgress,
    drawVisibility: dormantDraws,
  });
  assert.equal(snapshot.phase, LOTUS_DOCUMENT_ASSEMBLY_PHASE.DOCUMENT_READY);
  assert.equal(snapshot.locked, true);
});

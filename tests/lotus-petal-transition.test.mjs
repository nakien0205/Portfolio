import assert from "node:assert/strict";
import test from "node:test";

import {
  LOTUS_FRAGMENT_STORM_DRAW_LIMIT,
  LOTUS_FRAGMENT_STORM_LAYER_ORDER,
  LOTUS_FRAGMENT_STORM_SELECTED_LEAD_COUNT,
  LOTUS_FRAGMENT_STORM_TOTAL_LIMIT,
  LOTUS_PETAL_TRANSITION_DEFAULTS,
  LOTUS_PETAL_TRANSITION_PHASES,
  LOTUS_PETAL_TRANSITION_PROGRESS_KEYS,
  advanceLotusPetalDisassemblyProgress,
  canRetireLotusSceneForFragmentStorm,
  captureLotusPetalTransition,
  clampLotusPetalTransitionProgress,
  createLotusFragmentStormBudget,
  createLotusFragmentStormClearingState,
  createLotusFragmentStormInstanceProfile,
  createLotusPetalDisassemblyProfile,
  createLotusPetalEscapeBasis,
  createLotusPetalEscapeProfile,
  cleanupLotusPetalTransitionState,
  createLotusPetalTransitionProgress,
  getLotusFragmentStormClearingConfig,
  isLotusFragmentStormLayerCleared,
  sampleLotusPetalDisassemblyState,
  sampleLotusFragmentFloodTransform,
  sampleLotusPetalEscapePoint,
  sampleLotusPetalEscapeTransit,
  sampleLotusFragmentStormMotion,
  sampleLotusPetalTransitionProfileValue,
} from "../src/lotusPetalTransition.js";

const selectionSnapshot = {
  destinationId: "preview-odd-b",
  chapterRef: "chapter-preview-odd-b",
  revisit: false,
};

const sourceCapture = {
  destinationId: selectionSnapshot.destinationId,
  petalToLotusMatrix: [
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0.8, 0.025, -0.2, 1,
  ],
  lotusCenter: [0, 0.18, 0],
  escapeBasis: createLotusPetalEscapeBasis({
    cameraRight: [1, 0, 0],
    cameraUp: [0, 0, -1],
    cameraDepth: [0, 1, 0],
    petalToLotusMatrix: [
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      0.8, 0.025, -0.2, 1,
    ],
    lotusCenter: [0, 0.18, 0],
  }),
};

function transitionInput(transitionId = "petal-transition-1") {
  return {
    transitionId,
    selectionSnapshot,
    sourceCapture,
  };
}

test("petal transition phases are ordered and bounded", () => {
  assert.deepEqual(LOTUS_PETAL_TRANSITION_PHASES, [
    "capture",
    "disassemble",
    "escape",
    "storm",
    "storm-covered",
    "clearing",
    "assemble-ready",
  ]);
  assert.deepEqual(LOTUS_PETAL_TRANSITION_PROGRESS_KEYS, [
    "petalCaptureProgress",
    "petalDissolveProgress",
    "petalEscapeProgress",
    "petalFloodProgress",
    "petalCoverProgress",
    "petalFinishProgress",
  ]);

  const progress = createLotusPetalTransitionProgress({
    petalCaptureProgress: -2,
    petalDissolveProgress: 0.45,
    petalEscapeProgress: 4,
    petalFloodProgress: Number.NaN,
  });
  assert.deepEqual(progress, {
    petalCaptureProgress: 0,
    petalDissolveProgress: 0.45,
    petalEscapeProgress: 1,
    petalFloodProgress: 0,
    petalCoverProgress: 0,
    petalFinishProgress: 0,
  });
  assert.equal(clampLotusPetalTransitionProgress(-1), 0);
  assert.equal(clampLotusPetalTransitionProgress(0.6), 0.6);
  assert.equal(clampLotusPetalTransitionProgress(2), 1);
  assert.equal(LOTUS_PETAL_TRANSITION_DEFAULTS.escape.distance, 5.6);

  const sample = sampleLotusPetalTransitionProfileValue(72, 19, 3);
  assert.equal(
    sample,
    sampleLotusPetalTransitionProfileValue(72, 19, 3),
  );
  assert.ok(sample >= 0 && sample < 1);
});

test("selection capture keeps one immutable source", () => {
  const mutableSelection = { ...selectionSnapshot };
  const mutableCapture = {
    ...sourceCapture,
    petalToLotusMatrix: [...sourceCapture.petalToLotusMatrix],
    lotusCenter: [...sourceCapture.lotusCenter],
    escapeBasis: {
      ...sourceCapture.escapeBasis,
      center: [...sourceCapture.escapeBasis.center],
      sourceOrigin: [...sourceCapture.escapeBasis.sourceOrigin],
      screenRight: [...sourceCapture.escapeBasis.screenRight],
      screenUp: [...sourceCapture.escapeBasis.screenUp],
      depthDirection: [
        ...sourceCapture.escapeBasis.depthDirection,
      ],
      edgeDirection: [
        ...sourceCapture.escapeBasis.edgeDirection,
      ],
      curveDirection: [
        ...sourceCapture.escapeBasis.curveDirection,
      ],
      edgeScreenDirection: [
        ...sourceCapture.escapeBasis.edgeScreenDirection,
      ],
    },
  };
  const claim = captureLotusPetalTransition(
    null,
    {
      transitionId: "petal-transition-1",
      selectionSnapshot: mutableSelection,
      sourceCapture: mutableCapture,
    },
  );

  mutableSelection.destinationId = "changed";
  mutableCapture.petalToLotusMatrix[12] = 99;
  mutableCapture.lotusCenter[1] = 99;
  mutableCapture.escapeBasis.edgeDirection[0] = 99;

  assert.equal(claim.accepted, true);
  assert.equal(
    claim.state.selectionSnapshot.destinationId,
    selectionSnapshot.destinationId,
  );
  assert.deepEqual(
    claim.state.sourceCapture.petalToLotusMatrix,
    sourceCapture.petalToLotusMatrix,
  );
  assert.deepEqual(
    claim.state.sourceCapture.lotusCenter,
    sourceCapture.lotusCenter,
  );
  assert.deepEqual(
    claim.state.sourceCapture.escapeBasis.edgeDirection,
    sourceCapture.escapeBasis.edgeDirection,
  );
  assert.equal(Object.isFrozen(claim.state), true);
  assert.equal(
    Object.isFrozen(claim.state.selectionSnapshot),
    true,
  );
  assert.equal(
    Object.isFrozen(claim.state.sourceCapture),
    true,
  );
  assert.equal(
    Object.isFrozen(
      claim.state.sourceCapture.petalToLotusMatrix,
    ),
    true,
  );
  assert.equal(
    Object.isFrozen(claim.state.sourceCapture.escapeBasis),
    true,
  );
});

test("selection capture rejects duplicate activation", () => {
  const firstClaim = captureLotusPetalTransition(
    null,
    transitionInput(),
  );
  const duplicateClaim = captureLotusPetalTransition(
    firstClaim.state,
    transitionInput("petal-transition-2"),
  );

  assert.equal(firstClaim.accepted, true);
  assert.equal(duplicateClaim.accepted, false);
  assert.equal(duplicateClaim.state, firstClaim.state);
});

test("disassembly remains deterministic and tip-first", () => {
  const samples = {
    releaseDurationSample: 0.42,
    releaseDelaySample: 0.36,
  };
  const tipProfile = createLotusPetalDisassemblyProfile({
    tipProgress: 0.92,
    ...samples,
  });
  const repeatedTipProfile = createLotusPetalDisassemblyProfile({
    tipProgress: 0.92,
    ...samples,
  });
  const baseProfile = createLotusPetalDisassemblyProfile({
    tipProgress: 0.08,
    ...samples,
  });

  assert.deepEqual(tipProfile, repeatedTipProfile);
  assert.ok(tipProfile.releaseDelay < baseProfile.releaseDelay);
  assert.ok(tipProfile.releaseDuration >= 0.2);
  assert.ok(tipProfile.releaseDuration <= 0.3);
  assert.ok(baseProfile.releaseDelay >= 0);
  assert.ok(baseProfile.releaseDelay <= 1);
});

test("disassembly progress never restores the selected surface", () => {
  const progress = createLotusPetalTransitionProgress();
  const observed = [0.18, 0.62, 0.34, 0.91, 1, 0].map(
    (requestedProgress) =>
      advanceLotusPetalDisassemblyProgress(
        progress,
        requestedProgress,
      ),
  );

  assert.deepEqual(observed, [0.18, 0.62, 0.62, 0.91, 1, 1]);
  assert.equal(progress.petalDissolveProgress, 1);
});

test("released particles remain valid for the next phase", () => {
  const profiles = [0.95, 0.5, 0.05].map((tipProgress, index) =>
    createLotusPetalDisassemblyProfile({
      tipProgress,
      releaseDurationSample: 0.2 + index * 0.24,
      releaseDelaySample: 0.15 + index * 0.31,
    }),
  );

  profiles.forEach((profile) => {
    const terminalState = sampleLotusPetalDisassemblyState(
      profile,
      1,
    );
    assert.ok(
      Object.values(profile).every((value) => Number.isFinite(value)),
    );
    assert.equal(terminalState.released, true);
    assert.equal(terminalState.releaseProgress, 1);
    assert.equal(terminalState.particleAlpha, 1);
  });

  const progress = createLotusPetalTransitionProgress({
    petalDissolveProgress: 1,
  });
  assert.equal(progress.petalDissolveProgress, 1);
  assert.equal(progress.petalEscapeProgress, 0);
  assert.equal(progress.petalFloodProgress, 0);
  assert.equal(progress.petalCoverProgress, 0);
});

test("escape profile is deterministic and finite", () => {
  const profile = createLotusPetalEscapeProfile({
    seed: 72,
    particleIndex: 19,
  });
  const repeatedProfile = createLotusPetalEscapeProfile({
    seed: 72,
    particleIndex: 19,
  });
  const otherProfile = createLotusPetalEscapeProfile({
    seed: 72,
    particleIndex: 20,
  });

  assert.deepEqual(profile, repeatedProfile);
  assert.notDeepEqual(profile, otherProfile);
  assert.ok(
    Object.values(profile).every((value) => Number.isFinite(value)),
  );
  assert.ok(profile.distanceScale >= 0.88);
  assert.ok(profile.distanceScale <= 1.12);
  assert.ok(profile.curveScale >= 0.86);
  assert.ok(profile.curveScale <= 1.14);
  assert.ok(profile.depthScale >= 0.82);
  assert.ok(profile.depthScale <= 1.18);
  assert.ok(Math.abs(profile.laneOffset) <= 0.16);
  assert.ok(Math.abs(profile.streamOffset) <= 0.045);

  const pathSamples = [0, 0.5, 1].map((escapeProgress) =>
    sampleLotusPetalEscapeTransit({
      sourcePosition: [0.8, 0.025, -0.2],
      basis: sourceCapture.escapeBasis,
      profile,
      releaseDelay: 0.35,
      releaseProgress: 1,
      escapeProgress,
    }),
  );
  pathSamples.forEach((sample) => {
    assert.ok(
      sample.position.every((value) => Number.isFinite(value)),
    );
    assert.ok(Number.isFinite(sample.entryProgress));
    assert.ok(Number.isFinite(sample.pathProgress));
  });
  assert.ok(
    pathSamples[0].pathProgress <
      pathSamples[1].pathProgress,
  );
  assert.ok(
    pathSamples[1].pathProgress <
      pathSamples[2].pathProgress,
  );
});

test("escape path is continuous and curves toward the nearest edge", () => {
  const stableProfile = {
    distanceScale: 1,
    curveScale: 1,
    depthScale: 1,
    laneOffset: 0,
    streamOffset: 0,
  };
  const sourcePosition = [0.8, 0.025, -0.2];
  const samples = [0, 0.25, 0.5, 0.75, 1].map(
    (pathProgress) =>
      sampleLotusPetalEscapePoint({
        sourcePosition,
        basis: sourceCapture.escapeBasis,
        profile: stableProfile,
        pathProgress,
      }),
  );
  const edgeDirection =
    sourceCapture.escapeBasis.edgeDirection;
  const outwardDistances = samples.map((sample) =>
    sample.position.reduce(
      (total, value, index) =>
        total +
        (value - sourcePosition[index]) *
          edgeDirection[index],
      0,
    ),
  );

  assert.deepEqual(samples[0].position, sourcePosition);
  assert.ok(outwardDistances[4] > 5);
  outwardDistances.slice(1).forEach((distance, index) => {
    assert.ok(distance > outwardDistances[index]);
  });

  const straightMidpoint = sourcePosition.map(
    (value, index) =>
      (value + samples[4].position[index]) / 2,
  );
  const curveDeviation = Math.hypot(
    ...samples[2].position.map(
      (value, index) => value - straightMidpoint[index],
    ),
  );
  assert.ok(curveDeviation > 0.2);

  const before = sampleLotusPetalEscapePoint({
    sourcePosition,
    basis: sourceCapture.escapeBasis,
    profile: stableProfile,
    pathProgress: 0.49,
  });
  const after = sampleLotusPetalEscapePoint({
    sourcePosition,
    basis: sourceCapture.escapeBasis,
    profile: stableProfile,
    pathProgress: 0.51,
  });
  assert.ok(
    Math.hypot(
      ...after.position.map(
        (value, index) => value - before.position[index],
      ),
    ) < 0.2,
  );

  const joinedProgress = [
    [0.2, 0],
    [0.45, 0.08],
    [0.7, 0.24],
    [1, 0.58],
    [1, 1],
  ].map(([releaseProgress, escapeProgress]) =>
    sampleLotusPetalEscapeTransit({
      sourcePosition,
      basis: sourceCapture.escapeBasis,
      profile: stableProfile,
      releaseDelay: 0.2,
      releaseProgress,
      escapeProgress,
    }).pathProgress,
  );
  joinedProgress.slice(1).forEach((value, index) => {
    assert.ok(value >= joinedProgress[index]);
  });
});

test("different selected petals choose their own outward edge", () => {
  const petalMatrix = (x, z) => [
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    x, 0.025, z, 1,
  ];
  const createBasis = (x, z) =>
    createLotusPetalEscapeBasis({
      cameraRight: [1, 0, 0],
      cameraUp: [0, 0, -1],
      cameraDepth: [0, 1, 0],
      petalToLotusMatrix: petalMatrix(x, z),
      lotusCenter: [0, 0.18, 0],
    });
  const upperLeft = createBasis(-1, -1);
  const lower = createBasis(0, 1);
  const right = createBasis(1, 0);

  assert.ok(upperLeft.edgeScreenDirection[0] < 0);
  assert.ok(upperLeft.edgeScreenDirection[1] > 0);
  assert.ok(Math.abs(lower.edgeScreenDirection[0]) < 1e-12);
  assert.ok(lower.edgeScreenDirection[1] < 0);
  assert.ok(right.edgeScreenDirection[0] > 0);
  assert.ok(Math.abs(right.edgeScreenDirection[1]) < 1e-12);
  assert.notDeepEqual(
    upperLeft.edgeDirection,
    lower.edgeDirection,
  );
  assert.notDeepEqual(lower.edgeDirection, right.edgeDirection);
});

test("flood direction is fixed lower-left to upper-right", () => {
  const start = sampleLotusFragmentFloodTransform(0);
  const midpoint = sampleLotusFragmentFloodTransform(0.5);
  const end = sampleLotusFragmentFloodTransform(1);

  assert.deepEqual(start, {
    xPercent: -6,
    yPercent: 6,
  });
  assert.deepEqual(end, {
    xPercent: 0,
    yPercent: 0,
  });
  assert.ok(start.xPercent < midpoint.xPercent);
  assert.ok(midpoint.xPercent < end.xPercent);
  assert.ok(start.yPercent > midpoint.yPercent);
  assert.ok(midpoint.yPercent > end.yPercent);
  assert.match(
    LOTUS_PETAL_TRANSITION_DEFAULTS.flood.endClipPath,
    /150% 10%/,
  );
});

test("storm layer profiles are deterministic and bounded", () => {
  const budget = createLotusFragmentStormBudget();

  LOTUS_FRAGMENT_STORM_LAYER_ORDER.forEach((layer) => {
    const indexes = [
      0,
      Math.floor(budget.layerCounts[layer] / 2),
      budget.layerCounts[layer] - 1,
    ];

    indexes.forEach((instanceIndex) => {
      const first = createLotusFragmentStormInstanceProfile({
        layer,
        instanceIndex,
      });
      const second = createLotusFragmentStormInstanceProfile({
        layer,
        instanceIndex,
      });

      assert.deepEqual(first, second);
      assert.equal(Object.isFrozen(first), true);
      assert.ok(first.lane.every(Number.isFinite));
      assert.ok(first.shape.every((value) => value > 0));
      assert.ok(first.delay >= 0 && first.delay < 1);
      assert.ok(first.duration > 0);
      assert.ok(first.delay + first.duration <= 1 + 1e-12);
      assert.ok(first.speed > 0);
      assert.ok(first.travelDistance > 0);
      assert.ok(
        Number.isInteger(first.colorIndex) &&
          first.colorIndex >= 0 &&
          first.colorIndex <= 4,
      );
    });
  });
});

test("storm motion stays lower-left to upper-right for every layer", () => {
  LOTUS_FRAGMENT_STORM_LAYER_ORDER.forEach((layer) => {
    const profile = createLotusFragmentStormInstanceProfile({
      layer,
      instanceIndex: 7,
    });
    const early = sampleLotusFragmentStormMotion({
      profile,
      stormProgress:
        profile.delay + profile.duration * 0.25,
      aspect: 1920 / 936,
    });
    const late = sampleLotusFragmentStormMotion({
      profile,
      stormProgress:
        profile.delay + profile.duration * 0.75,
      aspect: 1920 / 936,
    });
    const covered = sampleLotusFragmentStormMotion({
      profile,
      stormProgress: 1,
      aspect: 1920 / 936,
    });
    const travel = [
      late.position[0] - early.position[0],
      late.position[1] - early.position[1],
    ];
    const coverageTravel = [
      covered.position[0] - late.position[0],
      covered.position[1] - late.position[1],
    ];

    assert.ok(early.directionProjection > 0);
    assert.ok(late.directionProjection > 0);
    assert.ok(covered.directionProjection > 0);
    assert.ok(travel[0] > 0);
    assert.ok(travel[1] > 0);
    assert.ok(coverageTravel[0] > 0);
    assert.ok(coverageTravel[1] > 0);
    assert.ok(
      travel[0] * late.direction[0] +
        travel[1] * late.direction[1] >
        0,
    );
  });
});

test("storm layer budgets preserve one selected lead and three bounded draws", () => {
  const budget = createLotusFragmentStormBudget();

  assert.equal(
    budget.selectedLeadCount,
    LOTUS_FRAGMENT_STORM_SELECTED_LEAD_COUNT,
  );
  assert.deepEqual(budget.layerCounts, {
    far: 3200,
    middle: 2400,
    foreground: 800,
  });
  assert.equal(budget.stormCount, 6400);
  assert.equal(budget.totalCount, 9600);
  assert.equal(budget.drawCount, 4);
  assert.equal(budget.perDrawLimit, LOTUS_FRAGMENT_STORM_DRAW_LIMIT);
  assert.equal(budget.totalLimit, LOTUS_FRAGMENT_STORM_TOTAL_LIMIT);
  Object.values(budget.layerCounts).forEach((count) => {
    assert.ok(count <= LOTUS_FRAGMENT_STORM_DRAW_LIMIT);
  });
  assert.ok(budget.totalCount <= LOTUS_FRAGMENT_STORM_TOTAL_LIMIT);
  assert.throws(
    () =>
      createLotusFragmentStormBudget({
        far: LOTUS_FRAGMENT_STORM_DRAW_LIMIT + 1,
      }),
    /between 1 and 4096/,
  );
  assert.throws(
    () =>
      createLotusFragmentStormBudget({
        far: LOTUS_FRAGMENT_STORM_DRAW_LIMIT,
        middle: LOTUS_FRAGMENT_STORM_DRAW_LIMIT,
        foreground: LOTUS_FRAGMENT_STORM_DRAW_LIMIT,
      }),
    /cannot exceed 12800/,
  );
});

test("scene retirement cannot precede complete storm coverage", () => {
  const progress = createLotusPetalTransitionProgress({
    petalCaptureProgress: 1,
    petalDissolveProgress: 1,
    petalEscapeProgress: 1,
    petalFloodProgress: 0.999,
    petalCoverProgress: 1,
  });

  assert.equal(
    canRetireLotusSceneForFragmentStorm(progress),
    false,
  );
  progress.petalFloodProgress = 1;
  progress.petalCoverProgress = 0;
  assert.equal(
    canRetireLotusSceneForFragmentStorm(progress),
    false,
  );
  progress.petalCoverProgress = 1;
  assert.equal(
    canRetireLotusSceneForFragmentStorm(progress),
    true,
  );
});

test("covered state does not reverse or restore the selected petal", () => {
  const progress = createLotusPetalTransitionProgress({
    petalDissolveProgress: 1,
    petalEscapeProgress: 1,
    petalFloodProgress: 1,
    petalCoverProgress: 1,
  });

  advanceLotusPetalDisassemblyProgress(progress, 0);

  assert.deepEqual(progress, {
    petalCaptureProgress: 0,
    petalDissolveProgress: 1,
    petalEscapeProgress: 1,
    petalFloodProgress: 1,
    petalCoverProgress: 1,
    petalFinishProgress: 0,
  });
});

test("clearing keeps every fragment moving toward the upper-right", () => {
  const aspect = 1920 / 936;

  LOTUS_FRAGMENT_STORM_LAYER_ORDER.forEach((layer) => {
    const count = createLotusFragmentStormBudget().layerCounts[layer];
    for (let instanceIndex = 0; instanceIndex < count; instanceIndex += 1) {
      const profile = createLotusFragmentStormInstanceProfile({
        layer,
        instanceIndex,
      });
      const covered = sampleLotusFragmentStormMotion({
        profile,
        stormProgress: 1,
        clearingProgress: 0,
        aspect,
      });
      const thresholdStep = sampleLotusFragmentStormMotion({
        profile,
        stormProgress: 1,
        clearingProgress: 0.000001,
        aspect,
      });
      const middle = sampleLotusFragmentStormMotion({
        profile,
        stormProgress: 1,
        clearingProgress: 0.55,
        aspect,
      });
      const late = sampleLotusFragmentStormMotion({
        profile,
        stormProgress: 1,
        clearingProgress: 0.85,
        aspect,
      });
      const thresholdVelocity = [
        (thresholdStep.position[0] - covered.position[0]) /
          0.000001 /
          LOTUS_PETAL_TRANSITION_DEFAULTS.timeline.clearingDuration,
        (thresholdStep.position[1] - covered.position[1]) /
          0.000001 /
          LOTUS_PETAL_TRANSITION_DEFAULTS.timeline.clearingDuration,
      ];

      assert.ok(
        Math.abs(thresholdVelocity[0] - covered.velocity[0]) <
          0.00001,
      );
      assert.ok(
        Math.abs(thresholdVelocity[1] - covered.velocity[1]) <
          0.00001,
      );
      assert.ok(middle.position[0] > covered.position[0]);
      assert.ok(middle.position[1] > covered.position[1]);
      assert.ok(late.position[0] > middle.position[0]);
      assert.ok(late.position[1] > middle.position[1]);
      assert.ok(middle.directionProjection > 0);
      assert.ok(late.directionProjection > 0);
    }
  });
});

test("offscreen culling preserves deterministic fragment identity", () => {
  const aspect = 1920 / 936;

  LOTUS_FRAGMENT_STORM_LAYER_ORDER.forEach((layer) => {
    const budget = createLotusFragmentStormBudget();
    const clearing =
      getLotusFragmentStormClearingConfig(layer);

    for (
      let instanceIndex = 0;
      instanceIndex < budget.layerCounts[layer];
      instanceIndex += 1
    ) {
      const profile = createLotusFragmentStormInstanceProfile({
        layer,
        instanceIndex,
      });
      const repeated = createLotusFragmentStormInstanceProfile({
        layer,
        instanceIndex,
      });
      const cleared = sampleLotusFragmentStormMotion({
        profile,
        stormProgress: 1,
        clearingProgress: clearing.cullProgress,
        aspect,
      });

      assert.deepEqual(profile, repeated);
      assert.equal(cleared.fragmentId, profile.id);
      assert.equal(cleared.seed, profile.seed);
      assert.equal(cleared.offscreen, true);
    }

    assert.equal(
      isLotusFragmentStormLayerCleared(
        layer,
        clearing.cullProgress,
      ),
      true,
    );
  });
});

test("assemble-ready requires an empty frame and retired Lotus scene", () => {
  const progress = createLotusPetalTransitionProgress({
    petalCaptureProgress: 1,
    petalDissolveProgress: 1,
    petalEscapeProgress: 1,
    petalFloodProgress: 1,
    petalCoverProgress: 1,
    petalFinishProgress: 1,
  });
  const activeScene = createLotusFragmentStormClearingState({
    progress,
    sceneRetired: false,
  });
  progress.petalFinishProgress = 0.999;
  const visibleStorm = createLotusFragmentStormClearingState({
    progress,
    sceneRetired: true,
  });
  progress.petalFinishProgress = 1;
  const ready = createLotusFragmentStormClearingState({
    progress,
    sceneRetired: true,
  });

  assert.equal(activeScene.assembleReady, false);
  assert.equal(visibleStorm.assembleReady, false);
  assert.ok(visibleStorm.visibleLayerCount > 0);
  assert.equal(ready.visibleLayerCount, 0);
  assert.equal(ready.culledLayerCount, 3);
  assert.equal(ready.assembleReady, true);
  assert.equal(ready.phase, "assemble-ready");
  assert.equal(ready.demandRenderActive, false);
});

test("assemble-ready never dispatches the obsolete covered-frame handoff", () => {
  const progress = createLotusPetalTransitionProgress({
    petalCaptureProgress: 1,
    petalDissolveProgress: 1,
    petalEscapeProgress: 1,
    petalFloodProgress: 1,
    petalCoverProgress: 1,
    petalFinishProgress: 1,
  });
  const blocked = createLotusFragmentStormClearingState({
    progress,
    sceneRetired: true,
    destinationCallbackCount: 1,
  });
  const ready = createLotusFragmentStormClearingState({
    progress,
    sceneRetired: true,
    destinationCallbackCount: 0,
  });

  assert.equal(blocked.obsoleteDestinationHandoffFired, true);
  assert.equal(blocked.assembleReady, false);
  assert.equal(ready.destinationCallbackCount, 0);
  assert.equal(ready.obsoleteDestinationHandoffFired, false);
  assert.equal(ready.assembleReady, true);
});

test("selection cleanup is idempotent", () => {
  const claim = captureLotusPetalTransition(
    null,
    transitionInput(),
  );
  const firstCleanup = cleanupLotusPetalTransitionState(
    claim.state,
  );
  const secondCleanup = cleanupLotusPetalTransitionState(
    firstCleanup.state,
  );
  const emptyCleanup = cleanupLotusPetalTransitionState(null);

  assert.equal(firstCleanup.changed, true);
  assert.equal(firstCleanup.state.cleaned, true);
  assert.equal(secondCleanup.changed, false);
  assert.equal(secondCleanup.state, firstCleanup.state);
  assert.deepEqual(emptyCleanup, {
    changed: false,
    state: null,
  });
});

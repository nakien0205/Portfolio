import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { after } from "node:test";

import reactPlugin from "@vitejs/plugin-react";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

import {
  CINEMATIC_PREVIEW_PARAMETER,
  CINEMATIC_PREVIEW_VALUE,
  resolveDevelopmentCinematicPreview,
} from "../src/cinematicPreview.js";
import { CAPABILITY_REASON, CAPABILITY_RESULT } from "../src/capabilityPreflight.js";
import {
  DARK_POOL_CAMERA,
  DARK_POOL_RENDERER_OPTIONS,
  DARK_POOL_WATER,
  getDarkPoolPointerStroke,
  getDarkPoolCameraDistance,
  getDarkPoolCameraPosition,
  supportsDarkPoolWebGL,
} from "../src/darkPoolRuntime.js";
import { PORTFOLIO_ROUTES } from "../src/route.js";

const vite = await createServer({
  appType: "custom",
  configFile: false,
  plugins: [reactPlugin()],
  server: { middlewareMode: true, hmr: false, ws: false },
});

const {
  default: CinematicRoute,
  DARK_POOL_PHASE,
  canActivateDarkPool,
  createDarkPoolMotionState,
} = await vite.ssrLoadModule("/src/components/CinematicRoute.jsx");

after(async () => {
  await vite.close();
});

function createPreviewWindow(search = "", hash = "") {
  return { location: { search, hash } };
}

function occurrences(source, pattern) {
  return [...source.matchAll(pattern)].length;
}

test("the development preview is explicit and direct evidence intent still wins", () => {
  assert.equal(CINEMATIC_PREVIEW_PARAMETER, "preview");
  assert.equal(CINEMATIC_PREVIEW_VALUE, "dark-pool");
  assert.equal(resolveDevelopmentCinematicPreview(createPreviewWindow()), null);
  assert.equal(
    resolveDevelopmentCinematicPreview(
      createPreviewWindow("?preview=unknown"),
    ),
    null,
  );

  assert.deepEqual(
    resolveDevelopmentCinematicPreview(
      createPreviewWindow("?preview=dark-pool"),
    ),
    {
      route: PORTFOLIO_ROUTES.CINEMATIC,
      result: CAPABILITY_RESULT.CINEMATIC_DARK_POOL,
      reason: CAPABILITY_REASON.CINEMATIC_ELIGIBLE,
    },
  );
  assert.deepEqual(
    resolveDevelopmentCinematicPreview(
      createPreviewWindow("?preview=dark-pool", "#evidence"),
    ),
    {
      route: PORTFOLIO_ROUTES.EVIDENCE,
      result: CAPABILITY_RESULT.EVIDENCE_INDEX,
      reason: CAPABILITY_REASON.EXPLICIT_EVIDENCE,
    },
  );
  assert.equal(resolveDevelopmentCinematicPreview(undefined), null);
});

test("the Dark Pool activation boundary is explicit and idempotent", () => {
  const motion = createDarkPoolMotionState();
  assert.deepEqual(motion, {
    phase: DARK_POOL_PHASE.DORMANT,
    pointerX: 0,
    pointerY: 0,
    pointerActive: 0,
    pointerEventSequence: 0,
    pointerEventTime: 0,
    waterResetSequence: 0,
    hover: 0,
    focus: 0,
    cue: 0,
    recognition: 0,
    pressure: 0,
    rise: 0,
    cameraTopDown: 0,
    open: 0,
    settle: 0,
  });
  assert.equal(canActivateDarkPool(DARK_POOL_PHASE.DORMANT, true), true);
  assert.equal(canActivateDarkPool(DARK_POOL_PHASE.DORMANT, false), false);
  assert.equal(canActivateDarkPool(DARK_POOL_PHASE.OPENING, true), false);
  assert.equal(canActivateDarkPool(DARK_POOL_PHASE.HUB_HANDOFF, true), false);
});

test("the Dark Pool camera contract is 30 degrees before activation and 90 degrees after", () => {
  const dormantPosition = getDarkPoolCameraPosition(
    DARK_POOL_CAMERA.dormantElevationDegrees,
  );
  const activatedPosition = getDarkPoolCameraPosition(
    DARK_POOL_CAMERA.activatedElevationDegrees,
  );

  function elevationFromPosition([x, y, z]) {
    return (
      (Math.atan2(
        y - DARK_POOL_CAMERA.target[1],
        Math.hypot(x, z),
      ) *
        180) /
      Math.PI
    );
  }

  assert.equal(DARK_POOL_CAMERA.dormantElevationDegrees, 30);
  assert.equal(DARK_POOL_CAMERA.activatedElevationDegrees, 90);
  assert.equal(DARK_POOL_CAMERA.fovDegrees, 42);
  assert.ok(
    Math.abs(elevationFromPosition(dormantPosition) - 30) < 1e-10,
  );
  assert.ok(
    Math.abs(elevationFromPosition(activatedPosition) - 90) < 1e-10,
  );
  assert.ok(Math.abs(activatedPosition[0]) < Number.EPSILON);
  assert.ok(Math.abs(activatedPosition[2]) < Number.EPSILON * 10);

  const portraitAspect = 390 / 844;
  assert.equal(
    getDarkPoolCameraDistance(portraitAspect, 0),
    DARK_POOL_CAMERA.orbitDistance,
  );
  assert.ok(
    getDarkPoolCameraDistance(portraitAspect, 1) >
      DARK_POOL_CAMERA.orbitDistance,
  );
  assert.equal(
    getDarkPoolCameraDistance(16 / 9, 1),
    DARK_POOL_CAMERA.orbitDistance,
  );
});

test("the Dark Pool water budget is desktop-first, bounded, and able to settle", () => {
  assert.equal(DARK_POOL_WATER.simulationResolution, 192);
  assert.equal(DARK_POOL_WATER.surfaceSize, 14);
  assert.equal(DARK_POOL_WATER.surfaceY, -0.86);
  assert.equal(DARK_POOL_WATER.surfaceSegments, 192);
  assert.equal(DARK_POOL_WATER.fixedStepSeconds, 1 / 60);
  assert.equal(DARK_POOL_WATER.maxSubsteps, 2);
  assert.ok(DARK_POOL_WATER.waveStiffness > 0);
  assert.ok(DARK_POOL_WATER.waveStiffness < 0.25);
  assert.ok(DARK_POOL_WATER.velocityDamping > 0);
  assert.ok(DARK_POOL_WATER.velocityDamping < 1);
  assert.ok(DARK_POOL_WATER.heightDamping > 0);
  assert.ok(DARK_POOL_WATER.heightDamping < 1);
  assert.ok(DARK_POOL_WATER.maximumHeight > 0);
  assert.ok(DARK_POOL_WATER.maximumVelocity > 0);
  assert.ok(DARK_POOL_WATER.strokeRadius <= 0.014);
  assert.ok(
    DARK_POOL_WATER.strokeRadius * DARK_POOL_WATER.simulationResolution >= 2,
  );
  assert.ok(
    DARK_POOL_WATER.strokeReferenceTravel < DARK_POOL_WATER.strokeRadius,
  );
  assert.ok(DARK_POOL_WATER.strokeMaximumGapMs <= 150);
  assert.ok(DARK_POOL_WATER.settleSteps >= 48);
  assert.ok(DARK_POOL_WATER.settleSteps <= 60);
  assert.ok(
    DARK_POOL_WATER.settleSteps * DARK_POOL_WATER.fixedStepSeconds <= 1,
  );
  assert.equal("mobileSimulationResolution" in DARK_POOL_WATER, false);
});

test("pointer strokes carry direction and integrate path dose without entry drops", () => {
  const slowStroke = getDarkPoolPointerStroke(0.2, 0.4, 100, 0.21, 0.4, 200);
  const fastStroke = getDarkPoolPointerStroke(0.2, 0.4, 100, 0.25, 0.4, 120);
  const wholeStroke = getDarkPoolPointerStroke(
    0.2,
    0.4,
    100,
    0.204,
    0.4,
    120,
  );
  const halfStrokeA = getDarkPoolPointerStroke(
    0.2,
    0.4,
    100,
    0.202,
    0.4,
    110,
  );
  const halfStrokeB = getDarkPoolPointerStroke(
    0.202,
    0.4,
    110,
    0.204,
    0.4,
    120,
  );

  assert.ok(slowStroke);
  assert.ok(fastStroke);
  assert.ok(wholeStroke);
  assert.ok(halfStrokeA);
  assert.ok(halfStrokeB);
  assert.ok(Math.abs(fastStroke.directionX - 1) < 1e-12);
  assert.ok(Math.abs(fastStroke.directionY) < 1e-12);
  assert.ok(fastStroke.speed > slowStroke.speed);
  assert.ok(fastStroke.strength > slowStroke.strength);
  assert.ok(fastStroke.strength <= DARK_POOL_WATER.strokeMaximumStrength);
  assert.equal(wholeStroke.elapsedMs, 20);
  assert.ok(Math.abs(wholeStroke.travel - 0.004) < 1e-12);
  assert.ok(wholeStroke.distanceDose < 1);
  assert.ok(
    Math.abs(
      wholeStroke.strength -
        (halfStrokeA.strength + halfStrokeB.strength),
    ) < 1e-12,
  );

  assert.equal(
    getDarkPoolPointerStroke(0.2, 0.4, 100, 0.25, 0.4, 250),
    null,
  );
  assert.equal(
    getDarkPoolPointerStroke(0.2, 0.4, 100, 0.2001, 0.4, 120),
    null,
  );
});

test("the WebGL probe gates Canvas without mounting an effectful Canvas fallback", () => {
  let requestedContext = null;
  let requestedOptions = null;
  let released = false;

  const supportedDocument = {
    createElement(tagName) {
      assert.equal(tagName, "canvas");
      return {
        getContext(contextName, options) {
          requestedContext = contextName;
          requestedOptions = options;
          return {
            getExtension(extensionName) {
              assert.equal(extensionName, "WEBGL_lose_context");
              return {
                loseContext() {
                  released = true;
                },
              };
            },
          };
        },
      };
    },
  };

  assert.equal(supportsDarkPoolWebGL(supportedDocument), true);
  assert.equal(requestedContext, "webgl2");
  assert.equal(requestedOptions, DARK_POOL_RENDERER_OPTIONS);
  assert.equal(released, true);
  assert.equal(supportsDarkPoolWebGL(undefined), false);
  assert.equal(
    supportsDarkPoolWebGL({
      createElement() {
        return { getContext: () => null };
      },
    }),
    false,
  );
  assert.equal(
    supportsDarkPoolWebGL({
      createElement() {
        throw new Error("blocked");
      },
    }),
    false,
  );
});

test("the cinematic shell remains semantic, sparse, and silent", () => {
  const markup = renderToStaticMarkup(
    React.createElement(CinematicRoute, { onExitToEvidence() {} }),
  );

  assert.equal(occurrences(markup, /<h1(?:\s|>)/g), 1);
  assert.equal(occurrences(markup, /<a(?:\s|>)/g), 1);
  assert.equal(occurrences(markup, /<button(?:\s|>)/g), 1);
  assert.match(markup, />Lotus experience<\/h1>/);
  assert.match(markup, /href="#evidence"/);
  assert.match(markup, /aria-label="Open the lotus"/);
  assert.match(markup, /disabled=""/);
  assert.equal(occurrences(markup, /<canvas(?:\s|>)/g), 0);
  assert.equal(occurrences(markup, /<audio(?:\s|>)/g), 0);
  assert.equal(occurrences(markup, /<img(?:\s|>)/g), 0);
  assert.doesNotMatch(
    markup,
    /move|hover|find|discover|click|begin|destination|progress|sound/i,
  );
});

test("the cinematic boot graph is lazy, one-canvas, and isolated from retired work", async () => {
  const [mainSource, previewSource, routeSource, shellSource, sceneSource, styles] =
    await Promise.all([
      readFile(new URL("../src/main.jsx", import.meta.url), "utf8"),
      readFile(new URL("../src/cinematicPreview.js", import.meta.url), "utf8"),
      readFile(new URL("../src/route.js", import.meta.url), "utf8"),
      readFile(
        new URL("../src/components/CinematicRoute.jsx", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL("../src/components/DarkPoolScene.jsx", import.meta.url),
        "utf8",
      ),
      readFile(new URL("../src/cinematic.css", import.meta.url), "utf8"),
    ]);

  assert.match(mainSource, /import\.meta\.env\.DEV/);
  assert.match(mainSource, /import\("\.\/components\/CinematicRoute\.jsx"\)/);
  assert.match(mainSource, /await import\(\s*"\.\/cinematicPreview\.js"/);
  assert.doesNotMatch(mainSource, /^import .+CinematicRoute/m);
  assert.doesNotMatch(mainSource, /from "gsap"|from "@react-three\/fiber"|from "three"/);
  assert.doesNotMatch(previewSource, /gsap|@react-three\/fiber|from "three"/);
  assert.doesNotMatch(routeSource, /gsap|@react-three\/fiber|from "three"/);

  assert.match(shellSource, /from "gsap"/);
  assert.match(shellSource, /from "@gsap\/react"/);
  assert.match(shellSource, /lazy\(\(\) => import\("\.\/DarkPoolScene\.jsx"\)\)/);
  assert.match(shellSource, /motion\.pointerEventTime = event\.timeStamp/);
  assert.match(shellSource, /motionRef\.current\.waterResetSequence \+= 1/);
  assert.match(
    shellSource,
    /window\.addEventListener\("blur", resetWaterInteraction\)/,
  );
  assert.doesNotMatch(shellSource, /ScrollTrigger|SignalScene|\.\/App|AudioContext|\/assets\//);

  assert.match(sceneSource, /from "@react-three\/fiber"/);
  assert.match(sceneSource, /from "three"/);
  assert.match(sceneSource, /GPUComputationRenderer/);
  assert.match(sceneSource, /textureWater/);
  assert.match(sceneSource, /getCurrentRenderTarget/);
  assert.match(sceneSource, /gpuCompute\?\.dispose\(\)/);
  assert.match(sceneSource, /activity\.remainingSteps/);
  assert.match(sceneSource, /uStrokeStartUv/);
  assert.match(sceneSource, /uStrokeEndUv/);
  assert.match(sceneSource, /uStrokeDirection/);
  assert.match(sceneSource, /float velocity = waterState\.g/);
  assert.match(sceneSource, /velocity \+= directionalImpulse/);
  assert.match(sceneSource, /height \+= velocity/);
  assert.match(sceneSource, /compactKernel/);
  assert.match(sceneSource, /readHeightSmooth/);
  assert.match(sceneSource, /runtime\.waterResetSequence/);
  assert.equal(occurrences(sceneSource, /<Canvas(?:\s|>)/g), 1);
  assert.match(sceneSource, /frameloop="demand"/);
  assert.match(sceneSource, /dpr=\{\[1, 1\.4\]\}/);
  assert.match(sceneSource, /1\.0 - smoothstep\(0\.2, 0\.72, radius\)/);
  assert.match(sceneSource, /supportsDarkPoolWebGL/);
  assert.doesNotMatch(
    sceneSource,
    /float ring =|uniform vec2 uPointer|localField|uDisturbance/,
  );
  assert.doesNotMatch(
    sceneSource,
    /pointerEnterStrength|cueTriggered|pressureTriggered|activity\.energy|flowDivergence|heightGradient|strokeHeightRatio|waterState\.gb/,
  );
  assert.doesNotMatch(sceneSource, /fallback=\{<Runtime/);
  assert.doesNotMatch(sceneSource, /useState|SignalParticles|ScrollTrigger|AudioContext|\/assets\//);
  assert.doesNotMatch(styles, /animation\s*:|@keyframes/);
});

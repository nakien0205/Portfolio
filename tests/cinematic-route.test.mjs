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
  assert.doesNotMatch(shellSource, /ScrollTrigger|SignalScene|\.\/App|AudioContext|\/assets\//);

  assert.match(sceneSource, /from "@react-three\/fiber"/);
  assert.match(sceneSource, /from "three"/);
  assert.equal(occurrences(sceneSource, /<Canvas(?:\s|>)/g), 1);
  assert.match(sceneSource, /frameloop="demand"/);
  assert.match(sceneSource, /dpr=\{\[1, 1\.4\]\}/);
  assert.match(sceneSource, /1\.0 - smoothstep\(0\.2, 0\.72, radius\)/);
  assert.match(sceneSource, /supportsDarkPoolWebGL/);
  assert.doesNotMatch(sceneSource, /fallback=\{<Runtime/);
  assert.doesNotMatch(sceneSource, /useState|SignalParticles|ScrollTrigger|AudioContext|\/assets\//);
  assert.doesNotMatch(styles, /animation\s*:|@keyframes/);
});

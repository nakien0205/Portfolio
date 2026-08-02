import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { after } from "node:test";

import reactPlugin from "@vitejs/plugin-react";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { createServer } from "vite";

import { DARK_POOL_PHASE } from "../src/darkPoolRuntime.js";
import {
  LOTUS_CHAPTER_REFS,
  LOTUS_DESTINATIONS,
} from "../src/data/lotusDestinations.js";
import {
  LOTUS_DESTINATION_FAILURE,
  LOTUS_DESTINATION_ISSUE,
  LOTUS_HUB_ARROW_KEYS,
  LOTUS_HUB_LAYOUT,
  LOTUS_HUB_PETAL_LABEL,
  LOTUS_HUB_RETRIEVAL_ANNOUNCEMENT,
  createLotusDestinationModel,
  createLotusHubLayout,
  createLotusHubReturnResult,
  createLotusHubSelectionSnapshot,
  createLotusHubSpatialNeighbors,
  getLotusHubPetalLabel,
  getLotusHubSpatialNeighbor,
  normalizeLotusHubRetrievedIds,
  selectLotusDestination,
} from "../src/lotusHubRuntime.js";
import {
  LOTUS_HUB_FIXTURE,
  resolveLotusHubPreview,
} from "../src/lotusHubPreview.js";
import {
  LOTUS_PETAL_DISSOLVE_COMPLETE,
  LOTUS_PETAL_PARTICLE_COUNT,
  LOTUS_PETAL_PARTICLE_LIMIT,
  configureLotusPetalDissolveMaterial,
  createLotusPetalParticleGeometry,
  createLotusPetalParticleMaterial,
  disposeLotusPetalParticles,
  setLotusPetalParticleCapture,
  setLotusPetalDissolveProgress,
} from "../src/lotusPetalParticles.js";
import {
  createLotusFragmentStormResources,
  disposeLotusFragmentStormResources,
} from "../src/lotusFragmentStorm.js";
import {
  LOTUS_FRAGMENT_STORM_LAYER_ORDER,
} from "../src/lotusPetalTransition.js";

const vite = await createServer({
  appType: "custom",
  configFile: false,
  plugins: [reactPlugin()],
  server: { middlewareMode: true, hmr: false, ws: false },
});

const { default: LotusHubControls } = await vite.ssrLoadModule(
  "/src/components/LotusHubControls.jsx",
);
const {
  default: CinematicRoute,
  canActivateLotusHubDestination,
} = await vite.ssrLoadModule("/src/components/CinematicRoute.jsx");

after(async () => {
  await vite.close();
});

function previewWindow(fixtureKey = null) {
  return {
    location: {
      search:
        fixtureKey === null ? "" : `?hubFixture=${fixtureKey}`,
    },
  };
}

function modelForFixture(fixtureKey) {
  const fixture = resolveLotusHubPreview(previewWindow(fixtureKey));
  assert.ok(fixture);
  return {
    fixture,
    model: createLotusDestinationModel(
      fixture.destinations,
      fixture.approvedChapterRefs,
    ),
  };
}

function occurrences(source, pattern) {
  return [...source.matchAll(pattern)].length;
}

async function readGlb(relativePath) {
  const asset = await readFile(new URL(relativePath, import.meta.url));
  assert.equal(asset.subarray(0, 4).toString("ascii"), "glTF");
  assert.equal(asset.readUInt32LE(4), 2);
  assert.equal(asset.readUInt32LE(8), asset.byteLength);

  const jsonLength = asset.readUInt32LE(12);
  assert.equal(asset.subarray(16, 20).toString("ascii"), "JSON");
  return {
    asset,
    gltf: JSON.parse(
      asset.subarray(20, 20 + jsonLength).toString("utf8"),
    ),
  };
}

function approximatelyEqual(left, right, tolerance = 1e-10) {
  return Math.abs(left - right) <= tolerance;
}

const noop = () => {};

test("production destinations fail closed until a separate mapping is approved", () => {
  assert.deepEqual(LOTUS_DESTINATIONS, []);
  assert.deepEqual(LOTUS_CHAPTER_REFS, []);
  assert.equal(Object.isFrozen(LOTUS_DESTINATIONS), true);
  assert.equal(Object.isFrozen(LOTUS_CHAPTER_REFS), true);

  const productionModel = createLotusDestinationModel(
    LOTUS_DESTINATIONS,
    LOTUS_CHAPTER_REFS,
  );
  assert.equal(productionModel.ok, false);
  assert.equal(
    productionModel.reason,
    LOTUS_DESTINATION_FAILURE.EMPTY_COLLECTION,
  );
  assert.deepEqual(productionModel.destinations, []);
});

test("destination validation admits only available approved internal references", () => {
  const model = createLotusDestinationModel(
    [
      {
        id: "destination-alpha",
        chapterRef: "chapter-alpha",
        available: true,
        title: "must not cross the Hub boundary",
        preview: "must not cross the Hub boundary",
        rank: 1,
      },
      {
        available: false,
        id: "withheld-destination",
        chapterRef: "withheld-chapter",
      },
    ],
    new Set(["chapter-alpha"]),
  );

  assert.equal(model.ok, true);
  assert.deepEqual(model.destinations, [
    { id: "destination-alpha", chapterRef: "chapter-alpha" },
  ]);
  assert.deepEqual(Object.keys(model.destinations[0]), [
    "id",
    "chapterRef",
  ]);
  assert.equal(Object.isFrozen(model), true);
  assert.equal(Object.isFrozen(model.destinations), true);
  assert.equal(Object.isFrozen(model.destinations[0]), true);
  assert.equal(
    selectLotusDestination(model, "destination-alpha"),
    model.destinations[0],
  );
  assert.equal(selectLotusDestination(model, "missing"), null);

  const invalidCollection = createLotusDestinationModel(null, []);
  assert.equal(invalidCollection.ok, false);
  assert.equal(
    invalidCollection.reason,
    LOTUS_DESTINATION_FAILURE.INVALID_COLLECTION,
  );

  const invalidAvailability = createLotusDestinationModel(
    [{ id: "a", chapterRef: "chapter-a", available: "true" }],
    ["chapter-a"],
  );
  assert.equal(invalidAvailability.ok, false);
  assert.equal(
    invalidAvailability.issues[0].code,
    LOTUS_DESTINATION_ISSUE.AVAILABILITY,
  );

  const duplicate = createLotusDestinationModel(
    [
      { id: "a", chapterRef: "chapter-a", available: true },
      { id: "a", chapterRef: "chapter-a", available: true },
    ],
    ["chapter-a"],
  );
  assert.equal(duplicate.ok, false);
  assert.equal(
    duplicate.issues.some(
      (issue) => issue.code === LOTUS_DESTINATION_ISSUE.DUPLICATE_ID,
    ),
    true,
  );

  for (const chapterRef of [
    "#public-fragment",
    "/public-route",
    "https://example.com/chapter",
  ]) {
    const publicLocation = createLotusDestinationModel(
      [{ id: "a", chapterRef, available: true }],
      [chapterRef],
    );
    assert.equal(publicLocation.ok, false);
    assert.equal(
      publicLocation.issues[0].code,
      LOTUS_DESTINATION_ISSUE.CHAPTER_REF,
    );
  }

  const unstableId = createLotusDestinationModel(
    [{ id: " a ", chapterRef: "chapter-a", available: true }],
    ["chapter-a"],
  );
  assert.equal(unstableId.ok, false);
  assert.equal(unstableId.issues[0].code, LOTUS_DESTINATION_ISSUE.ID);
});

test("development fixtures are allow-listed, immutable, and visibly non-production", () => {
  const expectedCounts = new Map([
    [LOTUS_HUB_FIXTURE.ODD, 5],
    [LOTUS_HUB_FIXTURE.EVEN, 6],
    [LOTUS_HUB_FIXTURE.RETRIEVED, 5],
  ]);

  assert.equal(
    resolveLotusHubPreview(previewWindow()).key,
    LOTUS_HUB_FIXTURE.ODD,
  );

  for (const [fixtureKey, expectedCount] of expectedCounts) {
    const { fixture, model } = modelForFixture(fixtureKey);
    assert.equal(model.ok, true);
    assert.equal(model.destinations.length, expectedCount);
    assert.equal(fixture.marker, `Development fixture · ${fixtureKey}`);
    assert.equal(Object.isFrozen(fixture), true);
    assert.equal(Object.isFrozen(fixture.destinations), true);
    assert.equal(Object.isFrozen(fixture.approvedChapterRefs), true);
  }

  const retrieved = resolveLotusHubPreview(
    previewWindow(LOTUS_HUB_FIXTURE.RETRIEVED),
  );
  assert.deepEqual(retrieved.retrievedIds, [
    "preview-retrieved-b",
    "preview-retrieved-e",
  ]);

  const invalid = modelForFixture(LOTUS_HUB_FIXTURE.INVALID);
  assert.equal(invalid.model.ok, false);
  assert.equal(
    invalid.model.reason,
    LOTUS_DESTINATION_FAILURE.INVALID_DESTINATION,
  );
  assert.equal(
    resolveLotusHubPreview(previewWindow("not-allow-listed")),
    null,
  );
  assert.equal(
    resolveLotusHubPreview({
      get location() {
        throw new Error("blocked location access");
      },
    }),
    null,
  );
});

test("odd and even layouts are camera-aligned, equal-angle, and clearance-safe", () => {
  for (const fixtureKey of [
    LOTUS_HUB_FIXTURE.ODD,
    LOTUS_HUB_FIXTURE.EVEN,
  ]) {
    const { model } = modelForFixture(fixtureKey);
    const layout = createLotusHubLayout(model.destinations);
    const repeatedLayout = createLotusHubLayout(model.destinations);

    assert.ok(layout);
    assert.deepEqual(layout, repeatedLayout);
    assert.equal(layout.petalCount, model.destinations.length);
    assert.equal(Object.isFrozen(layout), true);
    assert.equal(Object.isFrozen(layout.petals), true);
    assert.equal(Object.isFrozen(layout.cameraFit), true);
    assert.ok(layout.cameraFit.distanceScale > 1);
    const topAxisDistances = layout.petals
      .map((petal) =>
        Math.abs(
          Math.atan2(
            Math.sin(petal.angleRadians - Math.PI),
            Math.cos(petal.angleRadians - Math.PI),
          ),
        ),
      )
      .sort((left, right) => left - right);
    assert.equal(
      approximatelyEqual(
        topAxisDistances[0],
        layout.angularStepRadians / 2,
      ),
      true,
    );
    assert.equal(
      approximatelyEqual(
        topAxisDistances[1],
        layout.angularStepRadians / 2,
      ),
      true,
    );

    layout.petals.forEach((petal, index) => {
      assert.equal(petal.id, model.destinations[index].id);
      assert.equal(petal.scale, layout.petalScale);
      assert.equal(Object.isFrozen(petal), true);
      assert.equal(Object.isFrozen(petal.closed), true);
      assert.equal(Object.isFrozen(petal.open), true);
      assert.equal(Object.isFrozen(petal.closed.position), true);
      assert.equal(Object.isFrozen(petal.open.position), true);

      if (index > 0) {
        assert.equal(
          approximatelyEqual(
            petal.angleRadians - layout.petals[index - 1].angleRadians,
            layout.angularStepRadians,
          ),
          true,
        );
      }
    });

    const sectorHalfAngle = Math.min(
      layout.angularStepRadians / 2,
      Math.PI / 2 - Number.EPSILON * 4,
    );
    for (
      let sample = 1;
      sample < LOTUS_HUB_LAYOUT.clearanceSamples;
      sample += 1
    ) {
      const progress = sample / LOTUS_HUB_LAYOUT.clearanceSamples;
      const halfWidth =
        Math.pow(Math.sin(Math.PI * progress), 0.72) *
        LOTUS_HUB_LAYOUT.petalHalfWidth *
        layout.petalScale;
      const projectedDistance =
        progress *
        LOTUS_HUB_LAYOUT.petalLength *
        Math.sin(LOTUS_HUB_LAYOUT.openPetalRotationRadians) *
        layout.petalScale;
      const availableHalfWidth =
        (layout.centerRadius + projectedDistance) *
        Math.tan(sectorHalfAngle);

      assert.ok(
        availableHalfWidth + 1e-10 >=
          halfWidth * LOTUS_HUB_LAYOUT.petalClearance,
      );
    }
  }

  assert.equal(createLotusHubLayout([]), null);
  assert.equal(createLotusHubLayout([{ id: "a" }, { id: "a" }]), null);
});

test("spatial neighbors are deterministic and wrap at every radial boundary", () => {
  for (const fixtureKey of [
    LOTUS_HUB_FIXTURE.ODD,
    LOTUS_HUB_FIXTURE.EVEN,
  ]) {
    const { model } = modelForFixture(fixtureKey);
    const layout = createLotusHubLayout(model.destinations);
    const neighbors = createLotusHubSpatialNeighbors(layout);
    const repeatedNeighbors = createLotusHubSpatialNeighbors(layout);
    const points = layout.petals.map((petal) => ({
      id: petal.id,
      x: Math.sin(petal.angleRadians),
      y: -Math.cos(petal.angleRadians),
    }));

    assert.deepEqual(neighbors, repeatedNeighbors);
    assert.equal(Object.isFrozen(neighbors), true);
    for (const point of points) {
      for (const key of LOTUS_HUB_ARROW_KEYS) {
        const neighborId = getLotusHubSpatialNeighbor(
          neighbors,
          point.id,
          key,
        );
        assert.ok(points.some((candidate) => candidate.id === neighborId));
        assert.notEqual(neighborId, point.id);
      }
    }

    const top = points.reduce((best, point) =>
      point.y > best.y ? point : best,
    );
    const bottom = points.reduce((best, point) =>
      point.y < best.y ? point : best,
    );
    const right = points.reduce((best, point) =>
      point.x > best.x ? point : best,
    );
    const left = points.reduce((best, point) =>
      point.x < best.x ? point : best,
    );
    const pointById = new Map(points.map((point) => [point.id, point]));

    assert.equal(
      approximatelyEqual(
        pointById.get(neighbors[top.id].ArrowUp).y,
        bottom.y,
      ),
      true,
    );
    assert.equal(
      approximatelyEqual(
        pointById.get(neighbors[bottom.id].ArrowDown).y,
        top.y,
      ),
      true,
    );
    assert.equal(
      approximatelyEqual(
        pointById.get(neighbors[right.id].ArrowRight).x,
        left.x,
      ),
      true,
    );
    assert.equal(
      approximatelyEqual(
        pointById.get(neighbors[left.id].ArrowLeft).x,
        right.x,
      ),
      true,
    );
    assert.equal(
      getLotusHubSpatialNeighbor(neighbors, top.id, "Enter"),
      null,
    );
  }

  const onePetalLayout = createLotusHubLayout([{ id: "only" }]);
  const onePetalNeighbors = createLotusHubSpatialNeighbors(onePetalLayout);
  for (const key of LOTUS_HUB_ARROW_KEYS) {
    assert.equal(onePetalNeighbors.only[key], "only");
  }
  assert.equal(createLotusHubSpatialNeighbors(null), null);
});

test("selection, retrieval, revisit, and new-visit state stay exact and immutable", () => {
  const { model } = modelForFixture(LOTUS_HUB_FIXTURE.ODD);
  const destinationId = model.destinations[1].id;
  const chapterRef = model.destinations[1].chapterRef;
  const firstVisit = new Set();

  const firstSnapshot = createLotusHubSelectionSnapshot(
    model,
    destinationId,
    firstVisit,
  );
  assert.deepEqual(firstSnapshot, {
    destinationId,
    chapterRef,
    revisit: false,
  });
  assert.equal(Object.isFrozen(firstSnapshot), true);

  const firstReturn = createLotusHubReturnResult(
    model,
    firstVisit,
    destinationId,
  );
  assert.deepEqual(firstReturn.retrievedIds, [destinationId]);
  assert.equal(firstReturn.revisited, false);
  assert.equal(
    firstReturn.announcement,
    LOTUS_HUB_RETRIEVAL_ANNOUNCEMENT.RETRIEVED,
  );
  assert.equal(Object.isFrozen(firstReturn), true);
  assert.equal(Object.isFrozen(firstReturn.retrievedIds), true);

  const retrievedIds = new Set(firstReturn.retrievedIds);
  const revisitSnapshot = createLotusHubSelectionSnapshot(
    model,
    destinationId,
    retrievedIds,
  );
  assert.equal(revisitSnapshot.revisit, true);
  const revisitReturn = createLotusHubReturnResult(
    model,
    retrievedIds,
    destinationId,
  );
  assert.equal(revisitReturn.revisited, true);
  assert.equal(
    revisitReturn.announcement,
    LOTUS_HUB_RETRIEVAL_ANNOUNCEMENT.REVISITED,
  );

  assert.equal(
    getLotusHubPetalLabel(destinationId, new Set(), null),
    LOTUS_HUB_PETAL_LABEL.AVAILABLE,
  );
  assert.equal(
    getLotusHubPetalLabel(destinationId, retrievedIds, null),
    LOTUS_HUB_PETAL_LABEL.RETRIEVED,
  );
  assert.equal(
    getLotusHubPetalLabel(destinationId, retrievedIds, destinationId),
    LOTUS_HUB_PETAL_LABEL.OPENING,
  );

  assert.deepEqual(
    normalizeLotusHubRetrievedIds(
      model,
      new Set(["invalid", model.destinations[3].id, destinationId]),
    ),
    [destinationId, model.destinations[3].id],
  );
  assert.equal(
    createLotusHubSelectionSnapshot(model, "missing", retrievedIds),
    null,
  );
  assert.equal(
    createLotusHubReturnResult(model, retrievedIds, "missing"),
    null,
  );

  const secondVisit = new Set(normalizeLotusHubRetrievedIds(model));
  assert.equal(secondVisit.size, 0);
});

test("destination activation has one pure ready-state lock", () => {
  assert.equal(
    canActivateLotusHubDestination(DARK_POOL_PHASE.HUB_READY, null),
    true,
  );
  assert.equal(
    canActivateLotusHubDestination(DARK_POOL_PHASE.HUB_READY, {}),
    false,
  );
  for (const phase of [
    DARK_POOL_PHASE.DORMANT,
    DARK_POOL_PHASE.OPENING,
    DARK_POOL_PHASE.HUB_TRANSITION_BUSY,
  ]) {
    assert.equal(canActivateLotusHubDestination(phase, null), false);
  }
});

test("the semantic composite has one native roving control per destination", () => {
  const { model } = modelForFixture(LOTUS_HUB_FIXTURE.EVEN);
  const layout = createLotusHubLayout(model.destinations);
  const neighbors = createLotusHubSpatialNeighbors(layout);
  const rememberedFocusId = model.destinations[2].id;
  const retrievedId = model.destinations[4].id;
  const readyMarkup = renderToStaticMarkup(
    React.createElement(LotusHubControls, {
      destinations: model.destinations,
      focusRestoreSequence: 0,
      neighbors,
      onActivate: noop,
      onFocusChange: noop,
      onPressChange: noop,
      onRovingFocusChange: noop,
      phase: DARK_POOL_PHASE.HUB_READY,
      rememberedFocusId,
      retrievedIds: new Set([retrievedId]),
      selectedId: null,
    }),
  );

  assert.equal(occurrences(readyMarkup, /<ul(?:\s|>)/g), 1);
  assert.equal(occurrences(readyMarkup, /<button(?:\s|>)/g), 6);
  assert.equal(
    occurrences(readyMarkup, /data-lotus-petal-id=/g),
    model.destinations.length,
  );
  assert.match(readyMarkup, /aria-label="Lotus destinations"/);
  assert.equal(occurrences(readyMarkup, /tabindex="0"/g), 1);
  assert.equal(occurrences(readyMarkup, /tabindex="-1"/g), 5);
  assert.equal(
    occurrences(
      readyMarkup,
      /aria-label="Lotus petal, available"/g,
    ),
    5,
  );
  assert.equal(
    occurrences(
      readyMarkup,
      /aria-label="Lotus petal, retrieved"/g,
    ),
    1,
  );
  assert.doesNotMatch(readyMarkup, /aria-disabled=|disabled=""/);
  for (const destination of model.destinations) {
    assert.doesNotMatch(readyMarkup, new RegExp(destination.chapterRef));
  }

  const selectedId = model.destinations[1].id;
  const busyMarkup = renderToStaticMarkup(
    React.createElement(LotusHubControls, {
      destinations: model.destinations,
      focusRestoreSequence: 0,
      neighbors,
      onActivate: noop,
      onFocusChange: noop,
      onPressChange: noop,
      onRovingFocusChange: noop,
      phase: DARK_POOL_PHASE.HUB_TRANSITION_BUSY,
      rememberedFocusId: selectedId,
      retrievedIds: new Set([selectedId]),
      selectedId,
    }),
  );

  assert.match(busyMarkup, /aria-busy="true"/);
  assert.equal(occurrences(busyMarkup, /aria-disabled="true"/g), 6);
  assert.equal(occurrences(busyMarkup, /tabindex="0"/g), 0);
  assert.equal(occurrences(busyMarkup, /tabindex="-1"/g), 6);
  assert.equal(
    occurrences(
      busyMarkup,
      /aria-label="Lotus petal, opening"/g,
    ),
    1,
  );
});

test("the route fails closed and keeps a single dormant semantic entry", () => {
  const productionMarkup = renderToStaticMarkup(
    React.createElement(CinematicRoute, {
      onExitToEvidence: noop,
      onRouteFailure: noop,
    }),
  );
  assert.equal(productionMarkup, "");

  const fixture = resolveLotusHubPreview(
    previewWindow(LOTUS_HUB_FIXTURE.ODD),
  );
  const previewMarkup = renderToStaticMarkup(
    React.createElement(CinematicRoute, {
      hubPreview: fixture,
      onExitToEvidence: noop,
      onRouteFailure: noop,
    }),
  );
  assert.equal(occurrences(previewMarkup, /<h1(?:\s|>)/g), 1);
  assert.equal(occurrences(previewMarkup, /<a(?:\s|>)/g), 1);
  assert.equal(occurrences(previewMarkup, /<button(?:\s|>)/g), 1);
  assert.equal(occurrences(previewMarkup, /<canvas(?:\s|>)/g), 0);
  assert.match(previewMarkup, /aria-label="Open the lotus"/);
  assert.match(previewMarkup, /Development fixture · odd/);
});

test("the two source petals produce one bounded web GLB without baked animation", async () => {
  const sourceAssets = await Promise.all([
    readGlb("../lotus_petal.glb"),
    readGlb("../lotus_petal_2.glb"),
  ]);

  sourceAssets.forEach(({ gltf }) => {
    assert.equal(gltf.asset.version, "2.0");
    assert.equal(gltf.meshes.length, 1);
    assert.equal(gltf.nodes.length, 1);
    assert.equal(gltf.nodes[0].name, "lotus_model");
    assert.equal(gltf.nodes[0].mesh, 0);

    const [primitive] = gltf.meshes[0].primitives;
    assert.equal(gltf.meshes[0].primitives.length, 1);
    assert.equal(typeof primitive.attributes.POSITION, "number");
    assert.equal(typeof primitive.attributes.NORMAL, "number");
    assert.equal(typeof primitive.attributes.TEXCOORD_0, "number");
    assert.equal(typeof primitive.indices, "number");

    const material = gltf.materials[primitive.material];
    assert.equal(material.name, "Material.001");
    assert.equal(material.doubleSided, true);
    assert.equal(
      typeof material.pbrMetallicRoughness.baseColorTexture.index,
      "number",
    );
    assert.equal((gltf.animations ?? []).length, 0);
  });

  const { asset: webAsset, gltf: webGltf } = await readGlb(
    "../lotus_petals.web.glb",
  );
  assert.equal(webGltf.meshes.length, 2);
  assert.equal(webGltf.nodes.length, 2);
  assert.deepEqual(
    webGltf.nodes.map((node) => node.name),
    ["lotus_model", "lotus_bud_model"],
  );
  assert.equal(webGltf.materials.length, 1);
  assert.equal(webGltf.images.length, 1);
  assert.equal(webGltf.textures.length, 1);
  assert.equal((webGltf.animations ?? []).length, 0);
  assert.ok(
    webAsset.byteLength <
      sourceAssets.reduce(
        (total, sourceAsset) => total + sourceAsset.asset.byteLength,
        0,
      ),
  );

  webGltf.meshes.forEach((mesh, index) => {
    const primitive = mesh.primitives[0];
    const sourcePrimitive =
      sourceAssets[index].gltf.meshes[0].primitives[0];
    assert.equal(
      webGltf.accessors[primitive.attributes.POSITION].count,
      sourceAssets[index].gltf.accessors[
        sourcePrimitive.attributes.POSITION
      ].count,
    );
    assert.equal(primitive.material, 0);
  });
});

test("runtime petal particles are GPU-batched, deterministic, and release tip-first", () => {
  const sourceGeometry = new THREE.PlaneGeometry(2, 4, 6, 10);
  sourceGeometry.computeBoundingBox();
  const sourceBounds = sourceGeometry.boundingBox.clone();
  const particleCount = 1024;
  const firstParticles = createLotusPetalParticleGeometry(
    sourceGeometry,
    { count: particleCount, seed: 72 },
  );
  const secondParticles = createLotusPetalParticleGeometry(
    sourceGeometry,
    { count: particleCount, seed: 72 },
  );
  const sourcePosition =
    firstParticles.getAttribute("aSourcePosition");
  const sourceUv = firstParticles.getAttribute("aSourceUv");
  const particleMotion =
    firstParticles.getAttribute("aParticleMotion");
  const particleDirection =
    firstParticles.getAttribute("aParticleDirection");

  assert.equal(LOTUS_PETAL_PARTICLE_COUNT, 3200);
  assert.ok(
    LOTUS_PETAL_PARTICLE_COUNT <= LOTUS_PETAL_PARTICLE_LIMIT,
  );
  assert.equal(firstParticles.isInstancedBufferGeometry, true);
  assert.equal(firstParticles.instanceCount, particleCount);
  assert.equal(firstParticles.userData.particleCount, particleCount);
  assert.equal(
    firstParticles.userData.releaseAxis,
    "local-positive-y",
  );
  assert.ok(
    firstParticles.getAttribute("position").count *
      LOTUS_PETAL_PARTICLE_COUNT <=
      50000,
  );

  [
    "aSourcePosition",
    "aSourceNormal",
    "aSourceUv",
    "aParticleShape",
    "aParticleMotion",
    "aParticleDirection",
    "aParticleSpin",
    "aEscapeProfile",
    "aEscapeFlow",
  ].forEach((attributeName) => {
    const attribute =
      firstParticles.getAttribute(attributeName);
    assert.equal(
      attribute.count,
      particleCount,
    );
    assert.deepEqual(
      attribute.array,
      secondParticles.getAttribute(attributeName).array,
    );
    assert.ok(
      Array.from(attribute.array).every((value) =>
        Number.isFinite(value),
      ),
    );
  });

  let baseDelayTotal = 0;
  let baseSampleCount = 0;
  let tipDelayTotal = 0;
  let tipSampleCount = 0;

  for (let index = 0; index < particleCount; index += 1) {
    const sourceY = sourcePosition.getY(index);
    const tipProgress =
      (sourceY - sourceBounds.min.y) /
      (sourceBounds.max.y - sourceBounds.min.y);
    const releaseDelay = particleMotion.getX(index);
    const releaseDuration = particleMotion.getY(index);

    assert.ok(sourcePosition.getX(index) >= sourceBounds.min.x);
    assert.ok(sourcePosition.getX(index) <= sourceBounds.max.x);
    assert.ok(sourceY >= sourceBounds.min.y);
    assert.ok(sourceY <= sourceBounds.max.y);
    assert.ok(sourceUv.getX(index) >= 0);
    assert.ok(sourceUv.getX(index) <= 1);
    assert.ok(sourceUv.getY(index) >= 0);
    assert.ok(sourceUv.getY(index) <= 1);
    assert.ok(particleDirection.getY(index) > 0.9);
    assert.ok(releaseDelay >= 0);
    assert.ok(releaseDelay <= 1);
    assert.ok(releaseDuration >= 0.2);
    assert.ok(releaseDuration <= 0.3);

    if (tipProgress >= 0.8) {
      tipDelayTotal += releaseDelay;
      tipSampleCount += 1;
    } else if (tipProgress <= 0.2) {
      baseDelayTotal += releaseDelay;
      baseSampleCount += 1;
    }
  }

  assert.ok(tipSampleCount > 0);
  assert.ok(baseSampleCount > 0);
  assert.ok(
    tipDelayTotal / tipSampleCount <
      baseDelayTotal / baseSampleCount,
  );

  const texture = new THREE.Texture();
  const particleMaterial =
    createLotusPetalParticleMaterial(texture);
  assert.equal(particleMaterial.isShaderMaterial, true);
  assert.equal(
    particleMaterial.uniforms.uDissolveProgress.value,
    0,
  );
  assert.equal(
    particleMaterial.uniforms.uEscapeProgress.value,
    0,
  );
  assert.equal(
    particleMaterial.uniforms.uEscapeDistance.value,
    5.6,
  );
  assert.equal(
    particleMaterial.uniforms.uEscapeControlBend.value,
    1.05,
  );
  assert.equal(
    particleMaterial.uniforms.uEscapeDepthLift.value,
    0.42,
  );
  assert.equal(particleMaterial.uniforms.uMap.value, texture);
  assert.equal(particleMaterial.depthWrite, false);
  assert.match(
    particleMaterial.vertexShader,
    /uniform float uDissolveProgress/,
  );
  assert.match(
    particleMaterial.vertexShader,
    /uniform float uEscapeProgress/,
  );
  assert.match(
    particleMaterial.vertexShader,
    /attribute vec4 aEscapeProfile/,
  );
  assert.match(
    particleMaterial.vertexShader,
    /uniform vec3 uEscapeDirection/,
  );
  assert.match(
    particleMaterial.vertexShader,
    /vec3 curveControl\s*=/,
  );
  assert.match(
    particleMaterial.vertexShader,
    /vec3 escapeCenter\s*=/,
  );
  assert.doesNotMatch(
    particleMaterial.vertexShader,
    /mix\(\s*phaseTwoCenter/,
  );
  assert.match(
    particleMaterial.vertexShader,
    /float emergence = smoothstep\(0\.0, 0\.08, releaseProgress\)/,
  );
  assert.match(
    particleMaterial.vertexShader,
    /vParticleAlpha = emergence;/,
  );
  assert.doesNotMatch(
    particleMaterial.vertexShader,
    /smoothstep\(0\.84, 1\.0/,
  );

  const capture = {
    destinationId: "preview-odd-a",
    petalToLotusMatrix: [
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      0.4, 0.02, -0.2, 1,
    ],
    lotusCenter: [0, 0.18, 0],
    escapeBasis: {
      edgeDirection: [Math.sqrt(0.5), 0, -Math.sqrt(0.5)],
      curveDirection: [-Math.sqrt(0.5), 0, -Math.sqrt(0.5)],
      depthDirection: [0, 1, 0],
    },
  };
  assert.equal(
    setLotusPetalParticleCapture(particleMaterial, capture),
    true,
  );
  assert.deepEqual(
    particleMaterial.uniforms.uEscapeDirection.value.toArray(),
    capture.escapeBasis.edgeDirection,
  );
  assert.equal(
    particleMaterial.userData.captureDestinationId,
    capture.destinationId,
  );

  const surfaceMaterial = new THREE.MeshStandardMaterial();
  configureLotusPetalDissolveMaterial(
    surfaceMaterial,
    sourceBounds,
  );
  assert.equal(
    setLotusPetalDissolveProgress(surfaceMaterial, 0.48),
    true,
  );
  assert.equal(
    surfaceMaterial.userData.lotusPetalDissolveUniforms
      .uLotusPetalDissolveProgress.value,
    0.48,
  );
  setLotusPetalDissolveProgress(surfaceMaterial, 4);
  assert.equal(
    surfaceMaterial.userData.lotusPetalDissolveUniforms
      .uLotusPetalDissolveProgress.value,
    LOTUS_PETAL_DISSOLVE_COMPLETE,
  );

  const compiledShader = {
    uniforms: {},
    vertexShader:
      "#include <common>\nvoid main() {\n#include <begin_vertex>\n}",
    fragmentShader:
      "#include <common>\nvoid main() {\n#include <clipping_planes_fragment>\n}",
  };
  surfaceMaterial.onBeforeCompile(compiledShader, null);
  assert.match(
    compiledShader.vertexShader,
    /vLotusPetalLocalPosition = position/,
  );
  assert.match(
    compiledShader.fragmentShader,
    /lotusPetalThreshold < lotusPetalDissolveProgress/,
  );
  assert.equal(
    compiledShader.uniforms.uLotusPetalDissolveProgress,
    surfaceMaterial.userData.lotusPetalDissolveUniforms
      .uLotusPetalDissolveProgress,
  );

  disposeLotusPetalParticles(firstParticles, particleMaterial);
  secondParticles.dispose();
  surfaceMaterial.dispose();
  texture.dispose();
  sourceGeometry.dispose();
});

test("source ownership preserves one canvas, one ID mapping, and the exclusions", async () => {
  const [
    mainSource,
    destinationSource,
    previewSource,
    routeSource,
    controlsSource,
    lotusSource,
    particleSource,
    transitionSource,
    sceneSource,
    stylesSource,
    packageSource,
  ] = await Promise.all([
    readFile(new URL("../src/main.jsx", import.meta.url), "utf8"),
    readFile(
      new URL("../src/data/lotusDestinations.js", import.meta.url),
      "utf8",
    ),
    readFile(new URL("../src/lotusHubPreview.js", import.meta.url), "utf8"),
    readFile(
      new URL("../src/components/CinematicRoute.jsx", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../src/components/LotusHubControls.jsx", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../src/components/LotusSystem.jsx", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../src/lotusPetalParticles.js", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../src/lotusPetalTransition.js", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../src/components/DarkPoolScene.jsx", import.meta.url),
      "utf8",
    ),
    readFile(new URL("../src/cinematic.css", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);

  assert.match(mainSource, /import\.meta\.env\.DEV/);
  assert.match(
    mainSource,
    /await import\(\s*"\.\/cinematicPreview\.js"/,
  );
  assert.doesNotMatch(mainSource, /^import .+lotusHubPreview/m);
  assert.doesNotMatch(destinationSource, /evidence|record|project/i);
  assert.match(previewSource, /Development fixture ·/);

  assert.match(
    routeSource,
    /destinations=\{hubRuntime\.model\.destinations\}/,
  );
  assert.match(routeSource, /hubLayout=\{hubRuntime\.layout\}/);
  assert.match(routeSource, /onActivate=\{activateLotusDestination\}/);
  assert.match(
    routeSource,
    /onDestinationActivate=\{activateLotusDestination\}/,
  );
  assert.match(routeSource, /new Set\(/);
  assert.match(routeSource, /completeReturn: completeLotusReturn/);
  assert.match(
    routeSource,
    /focusHubOnReady: event\.detail === 0/,
  );
  assert.match(routeSource, /focusHubOnReadyRef\.current/);
  assert.match(
    routeSource,
    /resetTransientIntent\(\);\s*motion\.focus = 0;/,
  );
  assert.match(
    routeSource,
    /const handlePointerLeave = useCallback\(\(\) => \{\s*resetWaterInteraction\(\);/,
  );
  assert.match(
    routeSource,
    /canActivateLotusHubDestination\(\s*motion\.phase,\s*activeTransitionState/,
  );
  assert.match(routeSource, /petalDissolveProgress: 0/);
  assert.match(routeSource, /petalReturnOpacity: 1/);
  assert.match(routeSource, /captureLotusPetalTransition/);
  assert.match(routeSource, /paused: true/);
  assert.match(routeSource, /\.addLabel\(\s*"disintegrate"/);
  assert.match(routeSource, /\.addLabel\("petal-disintegrated"\)/);
  assert.doesNotMatch(
    routeSource,
    /\.addPause\(LOTUS_PETAL_TRANSITION_PHASES\[4\]\)/,
  );
  assert.match(routeSource, /LOTUS_PETAL_TRANSITION_PHASES\[5\]/);
  assert.match(routeSource, /LOTUS_PETAL_TRANSITION_PHASES\[6\]/);
  assert.match(routeSource, /petalEscapeProgress: 1/);
  assert.match(routeSource, /petalFloodProgress: 1/);
  assert.match(routeSource, /petalCoverProgress: 1/);
  assert.match(routeSource, /__lotusFragmentStormReview/);
  assert.doesNotMatch(routeSource, /cinematic-fragment-flood/);
  assert.doesNotMatch(routeSource, /sampleLotusFragmentFloodTransform/);
  assert.match(routeSource, /import\.meta\.env\.DEV/);
  assert.doesNotMatch(routeSource, /\.addLabel\("idle-return"\)/);
  assert.match(routeSource, /LOTUS_PETAL_TRANSITION_PHASES\[5\]/);
  assert.match(routeSource, /data-petal-transition-phase/);
  assert.doesNotMatch(routeSource, /gsap\.delayedCall/);
  assert.doesNotMatch(
    routeSource,
    /onDestinationHandoff\(snapshot\)/,
  );
  assert.doesNotMatch(routeSource, /onDestinationHandoff/);
  assert.doesNotMatch(
    routeSource,
    /selectedPetalOpacity|particleProgress/,
  );
  assert.doesNotMatch(routeSource, /\.addLabel\("reconstruct"\)/);
  assert.match(
    routeSource,
    /cleanupLotusPetalTransitionState\(activeOwner\.state\)/,
  );

  assert.match(controlsSource, /<ul/);
  assert.match(controlsSource, /aria-label="Lotus destinations"/);
  assert.match(controlsSource, /destinations\.map/);
  assert.match(controlsSource, /data-lotus-petal-id=\{destinationId\}/);
  assert.match(controlsSource, /event\.key === "Enter"/);
  assert.match(controlsSource, /event\.key === " "/);
  assert.match(controlsSource, /focusRestoreSequence <= 0/);

  assert.match(lotusSource, /layout\.petals\.map/);
  assert.match(lotusSource, /transitionCaptureRef\.current/);
  assert.match(lotusSource, /updateWorldMatrix\(true, true\)/);
  assert.match(lotusSource, /createLotusPetalEscapeBasis/);
  assert.match(
    lotusSource,
    /setFromMatrixColumn\(camera\.matrixWorld, 0\)/,
  );
  assert.match(lotusSource, /setLotusPetalParticleCapture/);
  assert.match(lotusSource, /ORIGINAL_CLOSED_LOTUS_SHELL/);
  assert.match(
    lotusSource,
    /import lotusPetalModelsUrl from "\.\.\/\.\.\/lotus_petals\.web\.glb\?url"/,
  );
  assert.match(
    lotusSource,
    /useLoader\.preload\(GLTFLoader, lotusPetalModelsUrl\)/,
  );
  assert.match(
    lotusSource,
    /useLoader\(GLTFLoader, lotusPetalModelsUrl\)/,
  );
  assert.doesNotMatch(lotusSource, /@react-three\/drei|useGLTF/);
  assert.match(lotusSource, /petalModels\.nodes\[PETAL_MODEL_NODE_NAME\]/);
  assert.match(
    lotusSource,
    /petalModels\.nodes\[BUD_PETAL_MODEL_NODE_NAME\]/,
  );
  assert.match(
    lotusSource,
    /petalModels\.materials\[PETAL_MODEL_MATERIAL_NAME\]/,
  );
  assert.match(lotusSource, /createModelPetalGeometry\(petalModelNode,/);
  assert.match(lotusSource, /createModelPetalGeometry\(budPetalModelNode,/);
  assert.match(
    lotusSource,
    /createLotusPetalParticleGeometry\(petalGeometry\)/,
  );
  assert.match(lotusSource, /createLotusPetalParticleMaterial/);
  assert.match(
    lotusSource,
    /configureLotusPetalDissolveMaterial/,
  );
  assert.match(lotusSource, /setLotusPetalDissolveProgress/);
  assert.match(lotusSource, /name=\{`lotus-petal-particles:/);
  assert.match(particleSource, /MeshSurfaceSampler/);
  assert.match(particleSource, /THREE\.InstancedBufferGeometry/);
  assert.match(particleSource, /uniform mat4 uPetalToLotus/);
  assert.match(particleSource, /uniform vec3 uEscapeDirection/);
  assert.match(particleSource, /attribute vec4 aEscapeProfile/);
  assert.match(particleSource, /uniform float uDissolveProgress/);
  assert.match(particleSource, /uniform float uEscapeProgress/);
  assert.match(
    particleSource,
    /setLotusPetalParticleCapture/,
  );
  assert.match(
    transitionSource,
    /"capture",\s*"disassemble",\s*"escape",\s*"flood",\s*"covered",\s*"handoff"/,
  );
  assert.match(
    transitionSource,
    /createLotusPetalEscapeBasis/,
  );
  assert.match(
    transitionSource,
    /createLotusPetalEscapeProfile/,
  );
  assert.match(particleSource, /LOTUS_PETAL_PARTICLE_COUNT = 3200/);
  assert.match(
    particleSource,
    /LOTUS_PETAL_DISSOLVE_COMPLETE = 1\.15/,
  );
  assert.match(particleSource, /releaseAxis = "local-positive-y"/);
  assert.match(
    particleSource,
    /createLotusPetalDisassemblyProfile/,
  );
  assert.match(
    particleSource,
    /vParticleAlpha = emergence;/,
  );
  assert.match(lotusSource, /map=\{petalTexture\}/);
  assert.match(lotusSource, /emissiveMap=\{petalTexture\}/);
  assert.doesNotMatch(lotusSource, /new THREE\.BufferGeometry/);
  assert.doesNotMatch(lotusSource, /Float32BufferAttribute/);
  assert.match(lotusSource, /name="lotus-original-closed-shell"/);
  assert.match(
    lotusSource,
    /name=\{`lotus-closed-petal:\$\{config\.id\}`\}/,
  );
  assert.match(lotusSource, /name=\{`lotus-petal:\$\{config\.id\}`\}/);
  assert.match(
    lotusSource,
    /interactive = phase === DARK_POOL_PHASE\.HUB_READY/,
  );
  assert.match(
    lotusSource,
    /openingInteractive = phase === DARK_POOL_PHASE\.DORMANT/,
  );
  assert.match(
    lotusSource,
    /raycast=\{interactive \? PETAL_RAYCAST : NO_RAYCAST\}/,
  );
  assert.match(lotusSource, /const blockDecorativePointer = \(event\) =>/);
  assert.match(lotusSource, /onPointerMove=\{blockDecorativePointer\}/);
  assert.match(lotusSource, /CLOSED_PETAL_WIDTH_SCALE/);
  assert.match(lotusSource, /CLOSED_PETAL_DEPTH_SCALE/);
  assert.match(lotusSource, /CLOSED_PETAL_ROTATION/);
  assert.match(lotusSource, /name="lotus-center"/);
  assert.match(lotusSource, /raycast=\{NO_RAYCAST\}/);
  assert.match(lotusSource, /centerWarmth = 0/);
  assert.match(lotusSource, /if \(!selected\) \{/);
  assert.doesNotMatch(
    lotusSource,
    /feedback\.selected \* 0\.075|feedback\.selected \* 0\.055/,
  );
  assert.doesNotMatch(lotusSource, /useState|setState/);
  assert.doesNotMatch(lotusSource, /petalCount\s*===/);

  const closedPetalStart = lotusSource.indexOf(
    "name={`lotus-closed-petal:${config.id}`}",
  );
  const closedPetalEnd = lotusSource.indexOf(
    "</mesh>",
    closedPetalStart,
  );
  assert.ok(closedPetalStart >= 0 && closedPetalEnd > closedPetalStart);
  const closedPetalSource = lotusSource.slice(
    closedPetalStart,
    closedPetalEnd,
  );
  assert.doesNotMatch(closedPetalSource, /transparent|opacity=|depthWrite/);

  const destinationStart = lotusSource.indexOf("layout.petals.map");
  const destinationEnd = lotusSource.indexOf(
    'name="lotus-center"',
    destinationStart,
  );
  assert.ok(destinationStart >= 0 && destinationEnd > destinationStart);
  const destinationPetalSource = lotusSource.slice(
    destinationStart,
    destinationEnd,
  );
  assert.equal(
    occurrences(destinationPetalSource, /<lineSegments(?:\s|>)/g),
    0,
  );
  assert.equal(
    occurrences(destinationPetalSource, /raycast=\{NO_RAYCAST\}/g),
    2,
  );
  assert.match(destinationPetalSource, /side=\{THREE\.BackSide\}/);
  assert.match(destinationPetalSource, /toneMapped=\{false\}/);

  const openingHitStart = lotusSource.indexOf(
    'name="lotus-opening-hit-area"',
  );
  const openingHitEnd = lotusSource.indexOf("</mesh>", openingHitStart);
  assert.ok(openingHitStart >= 0 && openingHitEnd > openingHitStart);
  const openingHitSource = lotusSource.slice(
    openingHitStart,
    openingHitEnd,
  );
  assert.match(
    openingHitSource,
    /raycast=\{openingInteractive \? PETAL_RAYCAST : NO_RAYCAST\}/,
  );
  assert.match(openingHitSource, /if \(!openingInteractive/);

  const centerStart = lotusSource.indexOf('name="lotus-center"');
  const centerEnd = lotusSource.indexOf("</mesh>", centerStart);
  assert.ok(centerStart >= 0 && centerEnd > centerStart);
  const centerSource = lotusSource.slice(centerStart, centerEnd);
  assert.doesNotMatch(
    centerSource,
    /onPointer|onClick|onFocus|tabIndex|aria-label/,
  );

  assert.equal(occurrences(sceneSource, /<Canvas(?:\s|>)/g), 1);
  assert.equal(occurrences(lotusSource, /<Canvas(?:\s|>)/g), 0);
  assert.match(sceneSource, /frameloop="demand"/);
  assert.match(
    sceneSource,
    /runtime\.petalDissolveProgress = motion\.petalDissolveProgress/,
  );
  assert.match(
    sceneSource,
    /runtime\.petalReturnOpacity = motion\.petalReturnOpacity/,
  );
  assert.match(sceneSource, /dpr=\{\[1, 1\.4\]\}/);
  assert.match(sceneSource, /<LotusSystem/);
  assert.doesNotMatch(
    stylesSource,
    /nth-child|petal-count|data-petal-count/,
  );
  assert.match(
    stylesSource,
    /url\("\/lotus-fragment-flood\.png"\)/,
  );
  assert.match(
    stylesSource,
    /data-petal-transition-phase="covered"/,
  );

  const combinedRuntimeSource = [
    routeSource,
    controlsSource,
    lotusSource,
    particleSource,
    sceneSource,
  ].join("\n");
  assert.doesNotMatch(
    combinedRuntimeSource,
    /localStorage|sessionStorage|indexedDB|document\.cookie/,
  );
  assert.doesNotMatch(
    combinedRuntimeSource,
    /ScrollTrigger|AudioContext|postprocessing|EffectComposer|UnrealBloomPass/,
  );
  assert.doesNotMatch(
    combinedRuntimeSource,
    /recommended|breadcrumb|minimap|tooltip|chapter route/i,
  );
  assert.doesNotMatch(
    combinedRuntimeSource,
    /onWheel|addEventListener\("wheel"|event\.key\s*===\s*"Escape"|Sound on|Muted/,
  );

  const packageJson = JSON.parse(packageSource);
  assert.equal("@react-three/postprocessing" in packageJson.dependencies, false);
  assert.equal("howler" in packageJson.dependencies, false);
});

test("runtime fragment storm replaces the PNG flood with three GPU-instanced layers", async () => {
  const resources = createLotusFragmentStormResources();

  try {
    assert.deepEqual(LOTUS_FRAGMENT_STORM_LAYER_ORDER, [
      "far",
      "middle",
      "foreground",
    ]);
    assert.deepEqual(resources.budget.layerCounts, {
      far: 3200,
      middle: 2400,
      foreground: 800,
    });
    assert.equal(resources.budget.totalCount, 9600);
    assert.equal(resources.budget.drawCount, 4);
    assert.equal(resources.material.isShaderMaterial, true);
    assert.equal(resources.material.transparent, true);
    assert.equal(resources.material.depthTest, false);
    assert.match(
      resources.material.vertexShader,
      /uStormProgress/,
    );
    assert.match(
      resources.material.vertexShader,
      /travelDirection/,
    );

    LOTUS_FRAGMENT_STORM_LAYER_ORDER.forEach((layer) => {
      const geometry = resources.layerGeometries[layer];
      assert.equal(geometry.isInstancedBufferGeometry, true);
      assert.equal(
        geometry.instanceCount,
        resources.budget.layerCounts[layer],
      );
      assert.equal(
        geometry.getAttribute("position"),
        resources.shardGeometry.getAttribute("position"),
      );
      [
        "aStormLane",
        "aStormShape",
        "aStormMotion",
        "aStormRotation",
        "aStormColor",
        "aStormDepth",
        "aStormIdentity",
        "aStormClearingDistance",
      ].forEach((attributeName) => {
        assert.equal(
          geometry.getAttribute(attributeName).count,
          geometry.instanceCount,
        );
      });
    });
  } finally {
    disposeLotusFragmentStormResources(resources);
  }

  const [
    routeSource,
    sceneSource,
    stormComponentSource,
    stormRuntimeSource,
    stylesSource,
  ] = await Promise.all([
    readFile(
      new URL("../src/components/CinematicRoute.jsx", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../src/components/DarkPoolScene.jsx", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL(
        "../src/components/LotusFragmentStorm.jsx",
        import.meta.url,
      ),
      "utf8",
    ),
    readFile(
      new URL("../src/lotusFragmentStorm.js", import.meta.url),
      "utf8",
    ),
    readFile(new URL("../src/cinematic.css", import.meta.url), "utf8"),
  ]);

  assert.match(sceneSource, /<LotusFragmentStorm/);
  assert.match(
    stormComponentSource,
    /LOTUS_FRAGMENT_STORM_LAYER_ORDER\.map/,
  );
  assert.match(
    stormRuntimeSource,
    /new THREE\.InstancedBufferGeometry\(\)/,
  );
  assert.match(stormRuntimeSource, /postArrivalProgress/);
  assert.match(stormRuntimeSource, /coverageInterlock/);
  assert.match(routeSource, /__lotusFragmentStormReview/);
  assert.match(routeSource, /seekStorm\(requestedProgress\)/);
  assert.match(routeSource, /setLayerVisibility\(requestedVisibility\)/);
  assert.doesNotMatch(routeSource, /\.addPause\(/);
  assert.match(
    routeSource,
    /LOTUS_PETAL_TRANSITION_PHASES\[5\]/,
  );
  assert.match(
    routeSource,
    /LOTUS_PETAL_TRANSITION_PHASES\[6\]/,
  );
  assert.doesNotMatch(routeSource, /cinematic-fragment-flood/);
  assert.doesNotMatch(routeSource, /__lotusPetalFloodReview/);
  assert.doesNotMatch(routeSource, /onDestinationHandoff/);
  assert.doesNotMatch(stylesSource, /lotus-fragment-flood\.png/);
  assert.doesNotMatch(stylesSource, /\.cinematic-fragment-flood/);
  await assert.rejects(
    readFile(
      new URL(
        "../public/lotus-fragment-flood.png",
        import.meta.url,
      ),
    ),
    (error) => error?.code === "ENOENT",
  );
});

test("storm ownership preserves one canvas, demand rendering, and Evidence", async () => {
  const [routeSource, sceneSource, stormComponentSource] =
    await Promise.all([
      readFile(
        new URL("../src/components/CinematicRoute.jsx", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL("../src/components/DarkPoolScene.jsx", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL(
          "../src/components/LotusFragmentStorm.jsx",
          import.meta.url,
        ),
        "utf8",
      ),
    ]);

  assert.equal(occurrences(sceneSource, /<Canvas(?:\s|>)/g), 1);
  assert.equal(
    occurrences(stormComponentSource, /<Canvas(?:\s|>)/g),
    0,
  );
  assert.match(sceneSource, /frameloop="demand"/);
  assert.match(sceneSource, /dpr=\{\[1, 1\.4\]\}/);
  assert.match(
    sceneSource,
    /name="dark-pool-retirable-scene"[\s\S]*visible=\{!sceneRetired\}/,
  );
  assert.match(
    sceneSource,
    /<LotusFragmentStorm[\s\S]*sceneRetired=\{sceneRetired\}/,
  );
  assert.match(
    stormComponentSource,
    /uStormProgress\.value =\s*stormProgress/,
  );
  const frameStart = stormComponentSource.indexOf(
    "useFrame(() => {",
  );
  const frameEnd = stormComponentSource.indexOf(
    "});",
    frameStart,
  );
  assert.ok(frameStart >= 0 && frameEnd > frameStart);
  const frameSource = stormComponentSource.slice(
    frameStart,
    frameEnd,
  );
  assert.doesNotMatch(
    frameSource,
    /setState|setMatrixAt|needsUpdate|forEach|\.map\(/,
  );
  assert.match(routeSource, /onUpdate: wakeScene/);
  assert.match(routeSource, /href="#evidence"/);
  assert.match(routeSource, /data-fragment-storm-covered/);
  assert.match(routeSource, /petalFinishProgress:\s*1/);
  assert.doesNotMatch(routeSource, /dispatchDestinationHandoff/);
});

test("runtime clearing ends with dormant storm layers and stopped demand rendering", async () => {
  const resources = createLotusFragmentStormResources();

  try {
    assert.equal(
      resources.material.uniforms.uClearingProgress.value,
      0,
    );
    assert.match(
      resources.material.vertexShader,
      /uClearingProgress/,
    );
    assert.match(
      resources.material.vertexShader,
      /continuityDistance/,
    );
    assert.match(
      resources.material.vertexShader,
      /aStormClearingDistance/,
    );
  } finally {
    disposeLotusFragmentStormResources(resources);
  }

  const [routeSource, sceneSource, stormComponentSource] =
    await Promise.all([
      readFile(
        new URL("../src/components/CinematicRoute.jsx", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL("../src/components/DarkPoolScene.jsx", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL(
          "../src/components/LotusFragmentStorm.jsx",
          import.meta.url,
        ),
        "utf8",
      ),
    ]);

  assert.doesNotMatch(routeSource, /\.addPause\(/);
  assert.match(routeSource, /petalFinishProgress:\s*1/);
  assert.match(routeSource, /publishAssembleReady/);
  assert.match(routeSource, /seekClearing\(requestedProgress\)/);
  assert.match(routeSource, /demandRenderActive:/);
  assert.match(routeSource, /destinationCallbackCount:\s*0/);
  assert.match(
    stormComponentSource,
    /uClearingProgress\.value =\s*finishProgress/,
  );
  assert.match(
    stormComponentSource,
    /isLotusFragmentStormLayerCleared/,
  );
  assert.match(stormComponentSource, /visibleLayerCount/);
  assert.match(stormComponentSource, /dormantLayerCount/);
  assert.doesNotMatch(
    stormComponentSource,
    /setMatrixAt|instanceMatrix\.needsUpdate/,
  );
  assert.equal(occurrences(sceneSource, /<Canvas(?:\s|>)/g), 1);
  assert.match(sceneSource, /frameloop="demand"/);
});

test("assemble-ready keeps Evidence operable and Lotus controls unfocusable", async () => {
  const [routeSource, sceneSource, stylesSource] =
    await Promise.all([
      readFile(
        new URL("../src/components/CinematicRoute.jsx", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL("../src/components/DarkPoolScene.jsx", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL("../src/cinematic.css", import.meta.url),
        "utf8",
      ),
    ]);

  assert.match(routeSource, /href="#evidence"/);
  assert.match(routeSource, /data-assemble-ready=/);
  assert.match(
    routeSource,
    /LOTUS_PETAL_TRANSITION_PHASES\[4\],[\s\S]*LOTUS_PETAL_TRANSITION_PHASES\[5\],[\s\S]*LOTUS_PETAL_TRANSITION_PHASES\[6\]/,
  );
  assert.match(
    routeSource,
    /phase === DARK_POOL_PHASE\.HUB_READY \|\|[\s\S]*phase === DARK_POOL_PHASE\.HUB_TRANSITION_BUSY/,
  );
  assert.doesNotMatch(routeSource, /onDestinationHandoff/);
  assert.doesNotMatch(routeSource, /handoff-ready|handoff-dispatched/);
  assert.match(sceneSource, /LOTUS_ASSEMBLE_READY_BACKGROUND = "#0b0306"/);
  assert.match(
    sceneSource,
    /sceneRetired[\s\S]*LOTUS_ASSEMBLE_READY_BACKGROUND/,
  );
  assert.match(
    stylesSource,
    /data-petal-transition-phase="clearing"[\s\S]*\.cinematic-semantic-layer/,
  );
  assert.match(
    stylesSource,
    /data-petal-transition-phase="assemble-ready"[\s\S]*\.cinematic-semantic-layer/,
  );
  assert.match(stylesSource, /background:\s*#0b0306/);
});

test("runtime cursor attraction reuses one canvas and the existing four fragment draws", async () => {
  const resources = createLotusFragmentStormResources();
  try {
    assert.equal(resources.budget.drawCount, 4);
    assert.equal(resources.budget.totalCount, 9600);
    assert.ok(resources.budget.totalCount <= 12800);
    assert.equal(resources.material.uniforms.uDocumentAssemblyEnabled.value, 0);
    assert.equal(resources.material.uniforms.uDocumentLooseOpacity.value, 0);
    assert.ok(resources.material.uniforms.uDocumentCursor.value.isVector2);
    assert.ok(
      resources.material.uniforms.uDocumentCohortProgress.value.isVector3,
    );
    assert.ok(
      resources.material.uniforms.uDocumentPageHalfSize.value
        .isVector2,
    );
    LOTUS_FRAGMENT_STORM_LAYER_ORDER.forEach((layer) => {
      const geometry = resources.layerGeometries[layer];
      assert.ok(geometry.instanceCount <= 4096);
      [
        "aDocumentTarget",
        "aDocumentOrigin",
        "aDocumentProfile",
        "aDocumentScale",
      ].forEach((attributeName) => {
        assert.equal(
          geometry.getAttribute(attributeName).count,
          geometry.instanceCount,
        );
      });
    });
  } finally {
    disposeLotusFragmentStormResources(resources);
  }

  const [sceneSource, lotusSource, stormSource] =
    await Promise.all([
      readFile(
        new URL(
          "../src/components/DarkPoolScene.jsx",
          import.meta.url,
        ),
        "utf8",
      ),
      readFile(
        new URL(
          "../src/components/LotusSystem.jsx",
          import.meta.url,
        ),
        "utf8",
      ),
      readFile(
        new URL(
          "../src/components/LotusFragmentStorm.jsx",
          import.meta.url,
        ),
        "utf8",
      ),
    ]);

  assert.equal(occurrences(sceneSource, /<Canvas(?:\s|>)/g), 1);
  assert.equal(occurrences(lotusSource, /<Canvas(?:\s|>)/g), 0);
  assert.equal(occurrences(stormSource, /<Canvas(?:\s|>)/g), 0);
  assert.match(sceneSource, /frameloop="demand"/);
  assert.match(sceneSource, /dpr=\{\[1, 1\.4\]\}/);
  assert.match(lotusSource, /uDocumentCohortProgress/);
  assert.match(stormSource, /uDocumentCohortProgress/);
  assert.doesNotMatch(
    `${lotusSource}\n${stormSource}`,
    /setMatrixAt|instanceMatrix\.needsUpdate/,
  );
});

test("held pointer streams from four edges and deposits only inside the activation area", async () => {
  const [assemblySource, contractSource, stormShaderSource] = await Promise.all([
    readFile(
      new URL(
        "../src/components/LotusDocumentAssembly.jsx",
        import.meta.url,
      ),
      "utf8",
    ),
    readFile(
      new URL(
        "../src/lotusDocumentAssembly.js",
        import.meta.url,
      ),
      "utf8",
    ),
    readFile(new URL("../src/lotusFragmentStorm.js", import.meta.url), "utf8"),
  ]);

  assert.match(assemblySource, /event\.button !== 0/);
  assert.match(assemblySource, /event\.isPrimary === false/);
  assert.match(assemblySource, /setPointerCapture/);
  assert.match(assemblySource, /isPointInLotusDocumentActivationArea/);
  assert.match(assemblySource, /advanceLotusDocumentSwipe/);
  assert.match(contractSource, /\["top", "right", "bottom", "left"\]/);
  assert.match(contractSource, /activationPadding:\s*96/);
  assert.match(contractSource, /activationPaddingMinimum:\s*72/);
  assert.match(contractSource, /activationPaddingMaximum:\s*128/);
  assert.match(stormShaderSource, /mix\(\s*aDocumentOrigin,\s*cursorCluster/);
  assert.match(stormShaderSource, /uDocumentCursorInside/);
  assert.doesNotMatch(
    stormShaderSource,
    /documentCurve|spiral|orbit|lens|cursorRing/i,
  );
});

test("three continuous swipes complete while idle hold and short passes cannot", async () => {
  const [assemblySource, contractSource] = await Promise.all([
    readFile(
      new URL(
        "../src/components/LotusDocumentAssembly.jsx",
        import.meta.url,
      ),
      "utf8",
    ),
    readFile(
      new URL(
        "../src/lotusDocumentAssembly.js",
        import.meta.url,
      ),
      "utf8",
    ),
  ]);

  assert.match(assemblySource, /owner\.continuousHoldSwipes >= 3/);
  assert.match(assemblySource, /distanceFromExtreme/);
  assert.match(assemblySource, /action\.extremePoint/);
  assert.match(assemblySource, /reversalThresholdPixels/);
  assert.match(contractSource, /actionFillCap:\s*1 \/ 3/);
  assert.match(contractSource, /fullSwipeThreshold:\s*0\.7/);
  assert.match(contractSource, /normalizedTravel/);
  assert.match(contractSource, /targetContribution/);
  assert.doesNotMatch(contractSource, /durationMinimumSeconds|reverseRate/);
});

test("activation exit release fade and rehold preserve locked document fill", async () => {
  const [assemblySource, routeSource, contractSource] =
    await Promise.all([
      readFile(
        new URL(
          "../src/components/LotusDocumentAssembly.jsx",
          import.meta.url,
        ),
        "utf8",
      ),
      readFile(
        new URL(
          "../src/components/CinematicRoute.jsx",
          import.meta.url,
        ),
        "utf8",
      ),
      readFile(
        new URL("../src/lotusDocumentAssembly.js", import.meta.url),
        "utf8",
      ),
    ]);

  assert.match(assemblySource, /advanceLotusLooseFragmentFade/);
  assert.match(assemblySource, /finalizeCurrentAction\(owner\)/);
  assert.match(assemblySource, /owner\.looseOpacity = fade\.opacity/);
  assert.match(assemblySource, /owner\.transientStreamsDormant = fade\.dormant/);
  assert.match(contractSource, /owner\.cohortProgress\[cohort\] \+= applied/);
  assert.match(contractSource, /Math\.max\(\s*0,\s*targetContribution - action\.contribution/);
  assert.doesNotMatch(contractSource, /cohortProgress\[[^\]]+\]\s*-=/);
  assert.match(assemblySource, /lostpointercapture/);
  assert.match(assemblySource, /visibilitychange/);
  assert.match(routeSource, /documentAssemblyRuntimeRef\.current\?\.resetForExit/);
});

test("Space and Enter each provide three focused virtual swipes without trapping Evidence", async () => {
  const [assemblySource, routeSource] = await Promise.all([
    readFile(
      new URL(
        "../src/components/LotusDocumentAssembly.jsx",
        import.meta.url,
      ),
      "utf8",
    ),
    readFile(
      new URL(
        "../src/components/CinematicRoute.jsx",
        import.meta.url,
      ),
      "utf8",
    ),
  ]);

  assert.match(assemblySource, /aria-label="Hold and swipe to assemble CV"/);
  assert.match(
    assemblySource,
    /Keyboard: press Space or Enter\s+three times\./,
  );
  assert.match(assemblySource, /aria-describedby=/);
  assert.match(assemblySource, /key === " " \|\| key === "Enter"/);
  assert.match(assemblySource, /event\.repeat/);
  assert.match(assemblySource, /pendingKeyRef/);
  assert.match(assemblySource, /createLotusVirtualSwipe/);
  assert.match(assemblySource, /virtualSwipeSeconds/);
  assert.match(
    assemblySource,
    /beginLooseFade\(\);\s+needsFrame = owner\.looseOpacity > 0;/,
  );
  assert.match(assemblySource, /documentRegionRef\.current\?\.focus/);
  assert.doesNotMatch(
    assemblySource,
    /window\.addEventListener\(\s*["']key(?:down|up)/,
  );
  assert.match(routeSource, /href="#evidence"/);
  assert.match(routeSource, /data-document-assembly-excluded="true"/);
});

test("document-ready renders the real CV and fallback Evidence links the same PDF", async () => {
  const [
    assemblySource,
    evidenceDataSource,
    evidenceSource,
    mainSource,
    capabilitySource,
    stylesSource,
  ] =
    await Promise.all([
      readFile(
        new URL(
          "../src/components/LotusDocumentAssembly.jsx",
          import.meta.url,
        ),
        "utf8",
      ),
      readFile(new URL("../src/data/evidence.js", import.meta.url), "utf8"),
      readFile(
        new URL(
          "../src/components/EvidenceIndex.jsx",
          import.meta.url,
        ),
        "utf8",
      ),
      readFile(new URL("../src/main.jsx", import.meta.url), "utf8"),
      readFile(
        new URL(
          "../src/capabilityPreflight.js",
          import.meta.url,
        ),
        "utf8",
      ),
      readFile(new URL("../src/cinematic.css", import.meta.url), "utf8"),
    ]);

  const pdfPath = "/assets/Nguyen-Trung-Kien-CV.pdf";
  assert.match(assemblySource, new RegExp(pdfPath.replaceAll("/", "\\/")));
  assert.match(evidenceDataSource, new RegExp(pdfPath.replaceAll("/", "\\/")));
  assert.match(evidenceDataSource, /id:\s*"cv"[\s\S]*available:\s*true/);
  assert.match(assemblySource, />\s*Open PDF\s*</);
  assert.match(assemblySource, />\s*Download CV\s*</);
  assert.match(assemblySource, /inert=\{locked \? undefined : true\}/);
  assert.match(assemblySource, /owner\.demandRenderActive = needsFrame/);
  assert.match(stylesSource, /aspect-ratio:\s*612 \/ 792/);
  assert.match(stylesSource, /lotus-document-outline-breathe/);
  assert.match(stylesSource, /--lotus-pdf-sidebar-crop:\s*300px/);
  assert.match(mainSource, /EvidenceIndex/);
  assert.match(mainSource, /CinematicRoute/);
  assert.match(evidenceSource, /href=\{cv\.href\}/);
  assert.match(evidenceSource, /download>CV/);
  assert.match(capabilitySource, /REDUCED_MOTION/);
  assert.match(
    capabilitySource,
    /TOUCH_OR_NO_FINE_POINTER/,
  );
  assert.match(capabilitySource, /NARROW_VIEWPORT/);
  assert.doesNotMatch(evidenceSource, /LotusDocumentAssembly/);
});

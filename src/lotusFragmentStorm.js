import * as THREE from "three";
import { createLotusArtifactLockDestination } from "./lotusDocumentAssembly.js";
import {
  LOTUS_FRAGMENT_STORM_LAYER_ORDER,
  createLotusFragmentStormBudget,
  createLotusFragmentStormInstanceProfile,
  getLotusFragmentStormLayerConfig,
} from "./lotusPetalTransition.js";

const STORM_PALETTE = Object.freeze([
  "#4b071c",
  "#751034",
  "#a80b49",
  "#d6537e",
  "#efadb9",
]);

const LAYER_TINTS = Object.freeze({
  far: "#5e0b29",
  middle: "#a51d50",
  foreground: "#d97998",
});

const vertexShader = /* glsl */ `
  #include <common>

  attribute vec2 aStormLane;
  attribute vec2 aStormShape;
  attribute vec4 aStormMotion;
  attribute vec3 aStormRotation;
  attribute vec3 aStormColor;
  attribute float aStormDepth;
  attribute float aStormIdentity;
  attribute float aStormClearingDistance;
  attribute vec2 aDocumentTarget;
  attribute vec2 aDocumentOrigin;
  attribute vec4 aDocumentProfile;
  attribute float aDocumentScale;

  uniform float uStormProgress;
  uniform float uClearingProgress;
  uniform float uStormAspect;
  uniform float uDocumentAssemblyEnabled;
  uniform vec2 uDocumentCursor;
  uniform float uDocumentCursorInside;
  uniform float uDocumentStreamTime;
  uniform float uDocumentLooseOpacity;
  uniform vec3 uDocumentCohortProgress;
  uniform vec3 uDocumentCohortAxis;
  uniform vec3 uDocumentCohortDirection;
  uniform float uDocumentHandoffProgress;
  uniform vec2 uDocumentPageHalfSize;

  varying vec3 vStormColor;
  varying float vStormLight;
  varying float vStormVisible;
  varying float vStormAlpha;

  mat3 stormRotationX(float angle) {
    float sine = sin(angle);
    float cosine = cos(angle);
    return mat3(
      1.0, 0.0, 0.0,
      0.0, cosine, sine,
      0.0, -sine, cosine
    );
  }

  mat3 stormRotationY(float angle) {
    float sine = sin(angle);
    float cosine = cos(angle);
    return mat3(
      cosine, 0.0, -sine,
      0.0, 1.0, 0.0,
      sine, 0.0, cosine
    );
  }

  mat3 stormRotationZ(float angle) {
    float sine = sin(angle);
    float cosine = cos(angle);
    return mat3(
      cosine, sine, 0.0,
      -sine, cosine, 0.0,
      0.0, 0.0, 1.0
    );
  }

  void main() {
    float safeAspect = max(uStormAspect, 0.0001);
    float localProgress = clamp(
      (uStormProgress - aStormMotion.x) /
        max(aStormMotion.y, 0.0001),
      0.0,
      1.0
    );
    float rawLocalProgress = max(
      (uStormProgress - aStormMotion.x) /
        max(aStormMotion.y, 0.0001),
      0.0
    );
    float postArrivalProgress = max(
      rawLocalProgress - 1.0,
      0.0
    );
    vec2 travelDirection = normalize(
      vec2(1.0 / safeAspect, 1.0)
    );
    vec2 center =
      aStormLane -
      travelDirection *
        aStormMotion.z *
        (1.0 - localProgress);
    center +=
      travelDirection *
      aStormMotion.z *
      postArrivalProgress *
      0.16;
    float continuityDistance =
      aStormMotion.z *
      0.16 /
      max(aStormMotion.y, 0.0001) *
      (3.2 / 3.35);
    float clearingDistance =
      continuityDistance * uClearingProgress +
      max(aStormClearingDistance - continuityDistance, 0.0) *
      uClearingProgress *
      uClearingProgress;
    center += travelDirection * clearingDistance;
    float spin =
      aStormRotation.z + aStormMotion.w * localProgress;

    if (uDocumentAssemblyEnabled > 0.5) {
      float cohort = aDocumentProfile.x;
      float cohortProgress = cohort < 0.5
        ? uDocumentCohortProgress.x
        : cohort < 1.5
          ? uDocumentCohortProgress.y
          : uDocumentCohortProgress.z;
      float cohortAxis = cohort < 0.5
        ? uDocumentCohortAxis.x
        : cohort < 1.5
          ? uDocumentCohortAxis.y
          : uDocumentCohortAxis.z;
      float cohortDirection = cohort < 0.5
        ? uDocumentCohortDirection.x
        : cohort < 1.5
          ? uDocumentCohortDirection.y
          : uDocumentCohortDirection.z;
      float pathRank = mix(
        aDocumentProfile.y,
        aDocumentProfile.z,
        step(0.5, cohortAxis)
      );
      pathRank = cohortDirection < 0.0 ? 1.0 - pathRank : pathRank;
      float locked = step(pathRank, cohortProgress);
      float frontDistance = max(pathRank - cohortProgress, 0.0);
      float transferActive =
        (1.0 - locked) *
        uDocumentCursorInside *
        (1.0 - smoothstep(0.0, 0.075, frontDistance));
      float streamSpeed = 0.72 + aDocumentProfile.w * 0.32;
      float streamPhase = fract(
        uDocumentStreamTime * streamSpeed + aDocumentProfile.w
      );
      float incomingProgress = smoothstep(0.0, 0.72, streamPhase);
      vec2 cursorCluster = uDocumentCursor + vec2(
        (aDocumentProfile.y - 0.5) * 0.045,
        (aDocumentProfile.z - 0.5) * 0.032
      );
      vec2 incomingCenter = mix(
        aDocumentOrigin,
        cursorCluster,
        incomingProgress
      );
      vec2 documentTarget =
        aDocumentTarget * uDocumentPageHalfSize;
      vec2 transferCenter = mix(
        cursorCluster,
        documentTarget,
        smoothstep(0.72, 1.0, streamPhase)
      );
      vec2 resolvedCenter = mix(
        incomingCenter,
        transferCenter,
        transferActive
      );
      resolvedCenter = mix(resolvedCenter, documentTarget, locked);

      mat3 documentRotation = stormRotationZ(
        aStormRotation.z * (1.0 - locked) * 0.18
      );
      vec3 documentShard = documentRotation * position;
      vec3 documentNormal = normalize(documentRotation * normal);
      vec2 documentOffset = vec2(
        documentShard.x * aStormShape.x * aDocumentScale /
          safeAspect,
        documentShard.y * aStormShape.y * aDocumentScale
      );
      gl_Position = vec4(
        resolvedCenter + documentOffset,
        0.12 - aStormDepth * 0.004,
        1.0
      );

      vec3 documentPaper = mix(
        vec3(0.80, 0.76, 0.74),
        vec3(0.96, 0.93, 0.90),
        0.54 + aStormDepth * 0.08
      );
      vStormColor = documentPaper;
      vStormLight =
        0.72 +
        abs(dot(documentNormal, normalize(vec3(-0.3, 0.42, 1.0)))) *
          0.28;
      float transientAlpha =
        (1.0 - locked) * uDocumentLooseOpacity *
        (0.48 + 0.52 * smoothstep(0.02, 0.22, streamPhase));
      float lockedAlpha =
        locked * (1.0 - uDocumentHandoffProgress);
      vStormAlpha = max(transientAlpha, lockedAlpha);
      vStormVisible = step(0.004, vStormAlpha);
      vStormVisible += aStormIdentity * 0.0;
      return;
    }

    mat3 rotation =
      stormRotationZ(spin) *
      stormRotationY(aStormRotation.y) *
      stormRotationX(aStormRotation.x);
    vec3 shard = rotation * position;
    vec3 shardNormal = normalize(rotation * normal);
    float coverageInterlock = smoothstep(
      0.94,
      0.998,
      uStormProgress
    );
    float coverageExpansion =
      1.0 +
      coverageInterlock *
        (6.0 - min(aStormDepth, 2.0) * 1.875);
    vec2 shardOffset = vec2(
      shard.x *
        aStormShape.x *
        coverageExpansion /
        safeAspect,
      shard.y * aStormShape.y * coverageExpansion
    );

    gl_Position = vec4(
      center + shardOffset,
      0.3 - aStormDepth * 0.12 + shard.z * 0.0001,
      1.0
    );

    vStormColor = aStormColor;
    vStormLight =
      0.68 +
      abs(dot(shardNormal, normalize(vec3(-0.3, 0.42, 1.0)))) *
        0.32;
    vStormVisible = step(
      aStormMotion.x + 0.00001,
      uStormProgress
    );
    vStormVisible += aStormIdentity * 0.0;
    vStormAlpha = 1.0;
  }
`;

const fragmentShader = /* glsl */ `
  #include <common>

  varying vec3 vStormColor;
  varying float vStormLight;
  varying float vStormVisible;
  varying float vStormAlpha;

  void main() {
    if (vStormVisible < 0.5 || vStormAlpha < 0.005) {
      discard;
    }

    gl_FragColor = vec4(
      vStormColor * vStormLight,
      vStormAlpha
    );

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function setInstancedAttribute(
  geometry,
  name,
  values,
  itemSize,
) {
  geometry.setAttribute(
    name,
    new THREE.InstancedBufferAttribute(values, itemSize),
  );
}

export function createLotusFragmentStormShardGeometry() {
  const geometry = new THREE.TetrahedronGeometry(1, 0);
  geometry.name = "lotus-fragment-storm-shared-shard";
  geometry.deleteAttribute("uv");
  return geometry;
}

export function createLotusFragmentStormLayerGeometry(
  layer,
  sharedShardGeometry,
) {
  const config = getLotusFragmentStormLayerConfig(layer);
  if (!sharedShardGeometry?.isBufferGeometry) {
    throw new TypeError(
      "Fragment storm layers require a shared shard geometry.",
    );
  }
  if (config.columns * config.rows !== config.count) {
    throw new Error(
      `Fragment storm layer "${layer}" has an invalid lane grid.`,
    );
  }

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(sharedShardGeometry.getIndex());
  geometry.setAttribute(
    "position",
    sharedShardGeometry.getAttribute("position"),
  );
  geometry.setAttribute(
    "normal",
    sharedShardGeometry.getAttribute("normal"),
  );

  const lanes = new Float32Array(config.count * 2);
  const shapes = new Float32Array(config.count * 2);
  const motions = new Float32Array(config.count * 4);
  const rotations = new Float32Array(config.count * 3);
  const colors = new Float32Array(config.count * 3);
  const depths = new Float32Array(config.count);
  const identities = new Float32Array(config.count);
  const clearingDistances = new Float32Array(config.count);
  const documentTargets = new Float32Array(config.count * 2);
  const documentOrigins = new Float32Array(config.count * 2);
  const documentProfiles = new Float32Array(config.count * 4);
  const documentScales = new Float32Array(config.count);
  const layerTint = new THREE.Color(LAYER_TINTS[layer]);

  for (let index = 0; index < config.count; index += 1) {
    const profile = createLotusFragmentStormInstanceProfile({
      layer,
      instanceIndex: index,
    });
    const color = new THREE.Color(
      STORM_PALETTE[profile.colorIndex],
    ).lerp(layerTint, 0.08 + profile.tone * 0.14);
    const documentDestination =
      createLotusArtifactLockDestination({
        draw: layer,
        instanceIndex: index,
      });

    lanes.set(profile.lane, index * 2);
    shapes.set(profile.shape, index * 2);
    motions[index * 4] = profile.delay;
    motions[index * 4 + 1] = profile.duration;
    motions[index * 4 + 2] = profile.travelDistance;
    motions[index * 4 + 3] = profile.spin;
    rotations.set(profile.rotation, index * 3);
    color.toArray(colors, index * 3);
    depths[index] = profile.depth;
    identities[index] = profile.instanceIndex;
    clearingDistances[index] = profile.clearingDistance;
    documentTargets.set(
      documentDestination.normalized,
      index * 2,
    );
    documentOrigins.set(
      documentDestination.edgeOrigin,
      index * 2,
    );
    documentProfiles[index * 4] = documentDestination.cohort;
    documentProfiles[index * 4 + 1] =
      documentDestination.pathRankX;
    documentProfiles[index * 4 + 2] =
      documentDestination.pathRankY;
    documentProfiles[index * 4 + 3] =
      documentDestination.streamDelay;
    documentScales[index] =
      documentDestination.scale * 0.48;
  }

  geometry.instanceCount = config.count;
  geometry.name = `lotus-fragment-storm-${layer}-geometry`;
  geometry.userData = {
    fragmentStormLayer: layer,
    instanceCount: config.count,
    deterministicSeed: config.seed,
    travelDirection: "lower-left-to-upper-right",
    documentAttractionOrigins: ["top", "right", "bottom", "left"],
    documentPathGeometry: "straight",
  };
  setInstancedAttribute(geometry, "aStormLane", lanes, 2);
  setInstancedAttribute(geometry, "aStormShape", shapes, 2);
  setInstancedAttribute(geometry, "aStormMotion", motions, 4);
  setInstancedAttribute(
    geometry,
    "aStormRotation",
    rotations,
    3,
  );
  setInstancedAttribute(geometry, "aStormColor", colors, 3);
  setInstancedAttribute(geometry, "aStormDepth", depths, 1);
  setInstancedAttribute(
    geometry,
    "aStormIdentity",
    identities,
    1,
  );
  setInstancedAttribute(
    geometry,
    "aStormClearingDistance",
    clearingDistances,
    1,
  );
  setInstancedAttribute(
    geometry,
    "aDocumentTarget",
    documentTargets,
    2,
  );
  setInstancedAttribute(
    geometry,
    "aDocumentOrigin",
    documentOrigins,
    2,
  );
  setInstancedAttribute(
    geometry,
    "aDocumentProfile",
    documentProfiles,
    4,
  );
  setInstancedAttribute(
    geometry,
    "aDocumentScale",
    documentScales,
    1,
  );
  return geometry;
}

export function createLotusFragmentStormMaterial() {
  const material = new THREE.ShaderMaterial({
    name: "lotus-fragment-storm-material",
    uniforms: {
      uStormProgress: { value: 0 },
      uClearingProgress: { value: 0 },
      uStormAspect: { value: 1 },
      uDocumentAssemblyEnabled: { value: 0 },
      uDocumentCursor: { value: new THREE.Vector2() },
      uDocumentCursorInside: { value: 0 },
      uDocumentStreamTime: { value: 0 },
      uDocumentLooseOpacity: { value: 0 },
      uDocumentCohortProgress: {
        value: new THREE.Vector3(),
      },
      uDocumentCohortAxis: { value: new THREE.Vector3() },
      uDocumentCohortDirection: {
        value: new THREE.Vector3(1, 1, 1),
      },
      uDocumentHandoffProgress: { value: 0 },
      uDocumentPageHalfSize: {
        value: new THREE.Vector2(0.32, 0.86),
      },
    },
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
  material.customProgramCacheKey = () =>
    "lotus-fragment-storm-v8-cursor-attraction";
  return material;
}

export function createLotusFragmentStormResources() {
  const budget = createLotusFragmentStormBudget();
  const shardGeometry = createLotusFragmentStormShardGeometry();
  const layerGeometries = Object.fromEntries(
    LOTUS_FRAGMENT_STORM_LAYER_ORDER.map((layer) => [
      layer,
      createLotusFragmentStormLayerGeometry(
        layer,
        shardGeometry,
      ),
    ]),
  );
  const material = createLotusFragmentStormMaterial();

  return Object.freeze({
    budget,
    shardGeometry,
    layerGeometries: Object.freeze(layerGeometries),
    material,
  });
}

export function disposeLotusFragmentStormResources(resources) {
  LOTUS_FRAGMENT_STORM_LAYER_ORDER.forEach((layer) => {
    resources?.layerGeometries?.[layer]?.dispose();
  });
  resources?.shardGeometry?.dispose();
  resources?.material?.dispose();
}

import * as THREE from "three";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import { createLotusArtifactLockDestination } from "./lotusDocumentAssembly.js";
import {
  LOTUS_PETAL_TRANSITION_DEFAULTS,
  createLotusPetalDisassemblyProfile,
  createLotusPetalEscapeProfile,
} from "./lotusPetalTransition.js";

export const LOTUS_PETAL_PARTICLE_COUNT = 3200;
export const LOTUS_PETAL_PARTICLE_LIMIT = 4096;
export const LOTUS_PETAL_DISSOLVE_COMPLETE = 1.15;

const clamp = THREE.MathUtils.clamp;
const DEFAULT_SEED = 0x51f15e;
const EPSILON = 1e-7;
const DISSOLVE_UNIFORM_KEY = "lotusPetalDissolveUniforms";
const DISSOLVE_SHADER_VERSION = "lotus-petal-dissolve-v1";
const DISSOLVE_NOISE_AMOUNT = 0.045;

const dissolveVertexPars = /* glsl */ `
  varying vec3 vLotusPetalLocalPosition;
`;

const dissolveVertexPosition = /* glsl */ `
  vLotusPetalLocalPosition = position;
`;

const dissolveFragmentPars = /* glsl */ `
  uniform float uLotusPetalDissolveProgress;
  uniform float uLotusPetalDissolveMinY;
  uniform float uLotusPetalDissolveMaxY;
  uniform float uLotusPetalDissolveNoiseAmount;

  varying vec3 vLotusPetalLocalPosition;

  float lotusPetalDissolveHash(vec2 point) {
    return fract(
      sin(dot(point, vec2(127.1, 311.7))) * 43758.5453123
    );
  }

  float lotusPetalDissolveNoise(vec2 point) {
    vec2 cell = floor(point);
    vec2 local = fract(point);
    vec2 blend = local * local * (3.0 - 2.0 * local);

    float lower = mix(
      lotusPetalDissolveHash(cell),
      lotusPetalDissolveHash(cell + vec2(1.0, 0.0)),
      blend.x
    );
    float upper = mix(
      lotusPetalDissolveHash(cell + vec2(0.0, 1.0)),
      lotusPetalDissolveHash(cell + vec2(1.0, 1.0)),
      blend.x
    );
    return mix(lower, upper, blend.y);
  }
`;

const dissolveFragmentDiscard = /* glsl */ `
  float lotusPetalDissolveProgress = clamp(
    uLotusPetalDissolveProgress,
    0.0,
    1.0
  );
  if (lotusPetalDissolveProgress > 0.0001) {
    float lotusPetalLength = max(
      uLotusPetalDissolveMaxY - uLotusPetalDissolveMinY,
      0.00001
    );
    float lotusPetalTipToBase = clamp(
      (uLotusPetalDissolveMaxY - vLotusPetalLocalPosition.y) /
        lotusPetalLength,
      0.0,
      1.0
    );
    float lotusPetalBroadNoise = lotusPetalDissolveNoise(
      vLotusPetalLocalPosition.xy * vec2(13.0, 9.0)
    );
    float lotusPetalFineNoise = lotusPetalDissolveHash(
      floor(vLotusPetalLocalPosition.xy * vec2(86.0, 72.0))
    );
    float lotusPetalThreshold = clamp(
      lotusPetalTipToBase +
        (
          lotusPetalBroadNoise * 0.68 +
          lotusPetalFineNoise * 0.32 -
          0.5
        ) *
        uLotusPetalDissolveNoiseAmount,
      0.0,
      1.0
    );

    if (
      lotusPetalDissolveProgress >= 0.9999 ||
      lotusPetalThreshold < lotusPetalDissolveProgress
    ) {
      discard;
    }
  }
`;

const vertexShader = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>

  attribute vec3 aSourcePosition;
  attribute vec3 aSourceNormal;
  attribute vec2 aSourceUv;
  attribute vec3 aParticleShape;
  attribute vec4 aParticleMotion;
  attribute vec3 aParticleDirection;
  attribute vec3 aParticleSpin;
  attribute vec4 aEscapeProfile;
  attribute vec2 aEscapeFlow;
  attribute vec2 aDocumentTarget;
  attribute vec2 aDocumentOrigin;
  attribute vec4 aDocumentProfile;

  uniform float uDissolveProgress;
  uniform float uEscapeProgress;
  uniform mat4 uPetalToLotus;
  uniform vec3 uEscapeDirection;
  uniform vec3 uEscapeCurveDirection;
  uniform vec3 uEscapeDepthDirection;
  uniform float uEscapeReleasePathPortion;
  uniform float uEscapeEntryStagger;
  uniform float uEscapeEntryWindow;
  uniform float uEscapeDistance;
  uniform float uEscapeControlAdvance;
  uniform float uEscapeControlBend;
  uniform float uEscapeEndBend;
  uniform float uEscapeDepthLift;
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
  uniform float uDocumentAspect;

  varying vec2 vPetalUv;
  varying float vParticleAlpha;
  varying float vParticleLight;
  varying float vDocumentMix;

  mat3 rotationX(float angle) {
    float sine = sin(angle);
    float cosine = cos(angle);
    return mat3(
      1.0, 0.0, 0.0,
      0.0, cosine, sine,
      0.0, -sine, cosine
    );
  }

  mat3 rotationY(float angle) {
    float sine = sin(angle);
    float cosine = cos(angle);
    return mat3(
      cosine, 0.0, -sine,
      0.0, 1.0, 0.0,
      sine, 0.0, cosine
    );
  }

  mat3 rotationZ(float angle) {
    float sine = sin(angle);
    float cosine = cos(angle);
    return mat3(
      cosine, sine, 0.0,
      -sine, cosine, 0.0,
      0.0, 0.0, 1.0
    );
  }

  void main() {
    float releaseStart = aParticleMotion.x;
    float releaseEnd = min(
      ${LOTUS_PETAL_DISSOLVE_COMPLETE.toFixed(2)},
      releaseStart + aParticleMotion.y
    );
    float releaseProgress = smoothstep(
      releaseStart,
      releaseEnd,
      uDissolveProgress
    );
    float releaseTravelProgress =
      releaseProgress *
      releaseProgress *
      (3.0 - 2.0 * releaseProgress);
    float escapeEntryStart = min(
      clamp(
        releaseStart * uEscapeEntryStagger + aEscapeFlow.x,
        0.0,
        1.0
      ),
      max(0.0, 1.0 - uEscapeEntryWindow)
    );
    float escapeEntryProgress = smoothstep(
      escapeEntryStart,
      escapeEntryStart + uEscapeEntryWindow,
      uEscapeProgress
    );
    float releasePathProgress =
      releaseTravelProgress * uEscapeReleasePathPortion;
    float escapePathProgress = clamp(
      (
        releasePathProgress +
        (1.0 - releasePathProgress) * escapeEntryProgress
      ) *
      releaseProgress,
      0.0,
      1.0
    );

    vec3 sourceNormal = normalize(aSourceNormal);
    vec3 referenceAxis =
      abs(sourceNormal.z) < 0.92
        ? vec3(0.0, 0.0, 1.0)
        : vec3(0.0, 1.0, 0.0);
    vec3 tangent = normalize(cross(referenceAxis, sourceNormal));
    vec3 bitangent = normalize(cross(sourceNormal, tangent));

    float emergence = smoothstep(0.0, 0.08, releaseProgress);
    vec3 shardPosition = position * aParticleShape * emergence;
    vec3 shardNormal = normal;
    float particleSpinProgress =
      escapePathProgress * aEscapeFlow.y;
    mat3 particleRotation =
      rotationZ(aParticleSpin.z * particleSpinProgress) *
      rotationY(aParticleSpin.y * particleSpinProgress) *
      rotationX(aParticleSpin.x * particleSpinProgress);
    shardPosition = particleRotation * shardPosition;
    shardNormal = normalize(particleRotation * shardNormal);

    vec3 orientedShard =
      tangent * shardPosition.x +
      bitangent * shardPosition.y +
      sourceNormal * shardPosition.z;
    vec3 orientedNormal = normalize(
      tangent * shardNormal.x +
      bitangent * shardNormal.y +
      sourceNormal * shardNormal.z
    );

    vec3 sourceCenter = (
      uPetalToLotus *
      vec4(aSourcePosition, 1.0)
    ).xyz;
    vec3 lotusOrientedShard =
      mat3(uPetalToLotus) * orientedShard;
    vec3 lotusSourceNormal = normalize(
      mat3(uPetalToLotus) * sourceNormal
    );
    vec3 lotusMicroDirection = normalize(
      mat3(uPetalToLotus) * aParticleDirection
    );
    vec3 curveControl =
      sourceCenter +
      uEscapeDirection * uEscapeControlAdvance +
      uEscapeCurveDirection *
        (
          uEscapeControlBend * aEscapeProfile.y +
          aEscapeProfile.w
        );
    vec3 curveEnd =
      sourceCenter +
      uEscapeDirection *
        uEscapeDistance *
        aEscapeProfile.x +
      uEscapeCurveDirection *
        (uEscapeEndBend + aEscapeProfile.w * 0.5) +
      uEscapeDepthDirection *
        uEscapeDepthLift *
        aEscapeProfile.z;
    float inverseEscapeProgress = 1.0 - escapePathProgress;
    vec3 escapeCenter =
      inverseEscapeProgress *
        inverseEscapeProgress *
        sourceCenter +
      2.0 *
        inverseEscapeProgress *
        escapePathProgress *
        curveControl +
      escapePathProgress *
        escapePathProgress *
        curveEnd;
    float curveEnvelope = sin(escapePathProgress * PI);
    escapeCenter +=
      uEscapeCurveDirection *
      aEscapeProfile.w *
      curveEnvelope;
    escapeCenter +=
      (
        lotusSourceNormal * 0.022 +
        lotusMicroDirection * 0.014
      ) *
      aParticleMotion.z *
      curveEnvelope;

    vec3 transformed = escapeCenter + lotusOrientedShard;
    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    vPetalUv = aSourceUv;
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
      float documentRotation =
        aParticleSpin.z * (1.0 - locked) * 0.06;
      vec2 documentShard = mat2(
        cos(documentRotation),
        sin(documentRotation),
        -sin(documentRotation),
        cos(documentRotation)
      ) * position.xy;
      documentShard *=
        aParticleShape.xy *
        (0.48 + aParticleMotion.w * 0.26);
      documentShard.x /= max(uDocumentAspect, 0.0001);
      gl_Position = vec4(
        resolvedCenter + documentShard,
        0.13 - aEscapeProfile.z * 0.005,
        1.0
      );
      float transientAlpha =
        (1.0 - locked) * uDocumentLooseOpacity *
        (0.48 + 0.52 * smoothstep(0.02, 0.22, streamPhase));
      float lockedAlpha =
        locked * (1.0 - uDocumentHandoffProgress);
      vParticleAlpha = max(transientAlpha, lockedAlpha);
      vParticleLight =
        0.76 +
        abs(dot(orientedNormal, normalize(vec3(-0.22, 0.38, 1.0)))) *
          0.24;
      vDocumentMix = 1.0;

      #include <fog_vertex>
      #ifdef USE_FOG
        vFogDepth = 0.0;
      #endif
      return;
    }

    vParticleAlpha = emergence;
    vParticleLight =
      0.72 +
      abs(dot(orientedNormal, normalize(vec3(-0.22, 0.38, 1.0)))) *
        0.28;
    vDocumentMix = 0.0;

    #include <fog_vertex>
  }
`;

const fragmentShader = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>

  uniform vec3 uColor;
  uniform float uEmissive;
  uniform float uHasMap;
  uniform sampler2D uMap;

  varying vec2 vPetalUv;
  varying float vParticleAlpha;
  varying float vParticleLight;
  varying float vDocumentMix;

  void main() {
    vec4 petalSample = vec4(1.0);
    if (uHasMap > 0.5) {
      petalSample = texture2D(uMap, vPetalUv);
    }

    float alpha = petalSample.a * vParticleAlpha;
    if (alpha < 0.015) {
      discard;
    }

    vec3 petalColor =
      uColor *
      petalSample.rgb *
      (vParticleLight + uEmissive * 0.12);
    petalColor = mix(
      petalColor,
      vec3(0.94, 0.90, 0.86),
      vDocumentMix * 0.92
    );
    gl_FragColor = vec4(petalColor, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

function createSeededRandom(seed) {
  let state = seed >>> 0;

  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function signedRandom(random) {
  return random() * 2 - 1;
}

function setInstancedAttribute(geometry, name, values, itemSize) {
  geometry.setAttribute(
    name,
    new THREE.InstancedBufferAttribute(values, itemSize),
  );
}

export function configureLotusPetalDissolveMaterial(
  material,
  petalBounds,
) {
  if (!material?.isMaterial) {
    throw new TypeError(
      "Lotus petal dissolve requires a Three.js material.",
    );
  }
  if (!petalBounds?.isBox3 || petalBounds.isEmpty()) {
    throw new TypeError(
      "Lotus petal dissolve requires non-empty petal bounds.",
    );
  }
  if (material.userData[DISSOLVE_UNIFORM_KEY]) {
    return material;
  }

  const uniforms = {
    uLotusPetalDissolveProgress: { value: 0 },
    uLotusPetalDissolveMinY: { value: petalBounds.min.y },
    uLotusPetalDissolveMaxY: { value: petalBounds.max.y },
    uLotusPetalDissolveNoiseAmount: {
      value: DISSOLVE_NOISE_AMOUNT,
    },
  };
  const previousOnBeforeCompile = material.onBeforeCompile;
  const previousProgramCacheKey = material.customProgramCacheKey;

  material.userData[DISSOLVE_UNIFORM_KEY] = uniforms;
  material.onBeforeCompile = (shader, renderer) => {
    previousOnBeforeCompile.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\n${dissolveVertexPars}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\n${dissolveVertexPosition}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\n${dissolveFragmentPars}`,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>\n${dissolveFragmentDiscard}`,
      );
  };
  material.customProgramCacheKey = () =>
    `${previousProgramCacheKey.call(material)}|${DISSOLVE_SHADER_VERSION}`;
  material.needsUpdate = true;
  return material;
}

export function setLotusPetalDissolveProgress(
  material,
  progress,
) {
  const uniforms = material?.userData?.[DISSOLVE_UNIFORM_KEY];
  if (!uniforms) {
    return false;
  }

  uniforms.uLotusPetalDissolveProgress.value = clamp(
    Number.isFinite(progress) ? progress : 0,
    0,
    LOTUS_PETAL_DISSOLVE_COMPLETE,
  );
  return true;
}

export function createLotusPetalParticleGeometry(
  sourceGeometry,
  {
    count = LOTUS_PETAL_PARTICLE_COUNT,
    seed = DEFAULT_SEED,
  } = {},
) {
  if (!sourceGeometry?.isBufferGeometry) {
    throw new TypeError(
      "Lotus particles require a BufferGeometry source.",
    );
  }
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > LOTUS_PETAL_PARTICLE_LIMIT
  ) {
    throw new RangeError(
      `Lotus particle count must be between 1 and ${LOTUS_PETAL_PARTICLE_LIMIT}.`,
    );
  }
  if (!Number.isInteger(seed)) {
    throw new TypeError("Lotus particle seed must be an integer.");
  }

  const sourcePosition = sourceGeometry.getAttribute("position");
  if (!sourcePosition || sourcePosition.count < 3) {
    throw new Error("Lotus petal geometry has no surface positions.");
  }

  const samplerGeometry = sourceGeometry.getAttribute("normal")
    ? sourceGeometry
    : sourceGeometry.clone();
  if (samplerGeometry !== sourceGeometry) {
    samplerGeometry.computeVertexNormals();
  }

  const bounds = new THREE.Box3().setFromBufferAttribute(sourcePosition);
  const petalLength = Math.max(
    bounds.max.y - bounds.min.y,
    EPSILON,
  );
  const random = createSeededRandom(seed);
  const samplerMesh = new THREE.Mesh(samplerGeometry);
  const sampler = new MeshSurfaceSampler(samplerMesh)
    .setRandomGenerator(random)
    .build();
  const sampledPosition = new THREE.Vector3();
  const sampledNormal = new THREE.Vector3(0, 0, 1);
  const sampledUv = new THREE.Vector2(0.5, 0.5);

  const sourcePositions = new Float32Array(count * 3);
  const sourceNormals = new Float32Array(count * 3);
  const sourceUvs = new Float32Array(count * 2);
  const particleShapes = new Float32Array(count * 3);
  const particleMotions = new Float32Array(count * 4);
  const particleDirections = new Float32Array(count * 3);
  const particleSpins = new Float32Array(count * 3);
  const escapeProfiles = new Float32Array(count * 4);
  const escapeFlows = new Float32Array(count * 2);
  const documentTargets = new Float32Array(count * 2);
  const documentOrigins = new Float32Array(count * 2);
  const documentProfiles = new Float32Array(count * 4);

  for (let index = 0; index < count; index += 1) {
    sampledUv.set(0.5, 0.5);
    sampler.sample(
      sampledPosition,
      sampledNormal,
      undefined,
      sampledUv,
    );
    sampledNormal.normalize();

    const tipProgress = clamp(
      (sampledPosition.y - bounds.min.y) / petalLength,
      0,
      1,
    );
    const releaseProfile = createLotusPetalDisassemblyProfile({
      tipProgress,
      releaseDurationSample: random(),
      releaseDelaySample: random(),
    });
    const { releaseDelay, releaseDuration } = releaseProfile;
    const travelDistance = petalLength * (1.25 + random() * 0.45);
    const size = petalLength * (0.0068 + random() * 0.0062);
    const direction = new THREE.Vector3(
      signedRandom(random) * 0.2,
      1 + random() * 0.18,
      signedRandom(random) * 0.16 + sampledNormal.z * 0.08,
    ).normalize();

    sampledPosition.toArray(sourcePositions, index * 3);
    sampledNormal.toArray(sourceNormals, index * 3);
    sampledUv.toArray(sourceUvs, index * 2);

    particleShapes[index * 3] = size * (0.58 + random() * 0.82);
    particleShapes[index * 3 + 1] =
      size * (0.42 + random() * 0.72);
    particleShapes[index * 3 + 2] =
      size * (0.28 + random() * 0.5);

    particleMotions[index * 4] = releaseDelay;
    particleMotions[index * 4 + 1] = releaseDuration;
    particleMotions[index * 4 + 2] = travelDistance;
    particleMotions[index * 4 + 3] = random();

    direction.toArray(particleDirections, index * 3);
    particleSpins[index * 3] =
      signedRandom(random) * (2.5 + random() * 4.5);
    particleSpins[index * 3 + 1] =
      signedRandom(random) * (2.5 + random() * 4.5);
    particleSpins[index * 3 + 2] =
      signedRandom(random) * (2.5 + random() * 4.5);

    const escapeProfile = createLotusPetalEscapeProfile({
      seed,
      particleIndex: index,
    });
    escapeProfiles[index * 4] = escapeProfile.distanceScale;
    escapeProfiles[index * 4 + 1] = escapeProfile.curveScale;
    escapeProfiles[index * 4 + 2] = escapeProfile.depthScale;
    escapeProfiles[index * 4 + 3] = escapeProfile.laneOffset;
    escapeFlows[index * 2] = escapeProfile.streamOffset;
    escapeFlows[index * 2 + 1] = 1.08 + random() * 0.34;

    const documentDestination =
      createLotusArtifactLockDestination({
        draw: "selected",
        instanceIndex: index,
      });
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
  }

  if (samplerGeometry !== sourceGeometry) {
    samplerGeometry.dispose();
  }

  const shardGeometry = new THREE.TetrahedronGeometry(1, 0);
  const particleGeometry = new THREE.InstancedBufferGeometry().copy(
    shardGeometry,
  );
  shardGeometry.dispose();
  particleGeometry.deleteAttribute("uv");
  particleGeometry.instanceCount = count;
  particleGeometry.name = "lotus-petal-particle-geometry";
  particleGeometry.userData.particleCount = count;
  particleGeometry.userData.releaseAxis = "local-positive-y";
  particleGeometry.userData.documentAttractionOrigins = [
    "top",
    "right",
    "bottom",
    "left",
  ];
  particleGeometry.userData.documentPathGeometry = "straight";

  setInstancedAttribute(
    particleGeometry,
    "aSourcePosition",
    sourcePositions,
    3,
  );
  setInstancedAttribute(
    particleGeometry,
    "aSourceNormal",
    sourceNormals,
    3,
  );
  setInstancedAttribute(
    particleGeometry,
    "aSourceUv",
    sourceUvs,
    2,
  );
  setInstancedAttribute(
    particleGeometry,
    "aParticleShape",
    particleShapes,
    3,
  );
  setInstancedAttribute(
    particleGeometry,
    "aParticleMotion",
    particleMotions,
    4,
  );
  setInstancedAttribute(
    particleGeometry,
    "aParticleDirection",
    particleDirections,
    3,
  );
  setInstancedAttribute(
    particleGeometry,
    "aParticleSpin",
    particleSpins,
    3,
  );
  setInstancedAttribute(
    particleGeometry,
    "aEscapeProfile",
    escapeProfiles,
    4,
  );
  setInstancedAttribute(
    particleGeometry,
    "aEscapeFlow",
    escapeFlows,
    2,
  );
  setInstancedAttribute(
    particleGeometry,
    "aDocumentTarget",
    documentTargets,
    2,
  );
  setInstancedAttribute(
    particleGeometry,
    "aDocumentOrigin",
    documentOrigins,
    2,
  );
  setInstancedAttribute(
    particleGeometry,
    "aDocumentProfile",
    documentProfiles,
    4,
  );

  return particleGeometry;
}

export function createLotusPetalParticleMaterial(petalTexture) {
  const fogUniforms = THREE.UniformsUtils.clone(
    THREE.UniformsLib.fog,
  );
  const material = new THREE.ShaderMaterial({
    name: "lotus-petal-particle-material",
    uniforms: {
      ...fogUniforms,
      uColor: { value: new THREE.Color("#fff7f9") },
      uEmissive: { value: 0.18 },
      uHasMap: { value: petalTexture ? 1 : 0 },
      uMap: { value: petalTexture ?? null },
      uDissolveProgress: { value: 0 },
      uEscapeProgress: { value: 0 },
      uPetalToLotus: { value: new THREE.Matrix4() },
      uEscapeDirection: {
        value: new THREE.Vector3(0, 0, -1),
      },
      uEscapeCurveDirection: {
        value: new THREE.Vector3(-1, 0, 0),
      },
      uEscapeDepthDirection: {
        value: new THREE.Vector3(0, 1, 0),
      },
      uEscapeReleasePathPortion: {
        value:
          LOTUS_PETAL_TRANSITION_DEFAULTS.escape
            .releasePathPortion,
      },
      uEscapeEntryStagger: {
        value:
          LOTUS_PETAL_TRANSITION_DEFAULTS.escape.entryStagger,
      },
      uEscapeEntryWindow: {
        value:
          LOTUS_PETAL_TRANSITION_DEFAULTS.escape.entryWindow,
      },
      uEscapeDistance: {
        value:
          LOTUS_PETAL_TRANSITION_DEFAULTS.escape.distance,
      },
      uEscapeControlAdvance: {
        value:
          LOTUS_PETAL_TRANSITION_DEFAULTS.escape.controlAdvance,
      },
      uEscapeControlBend: {
        value:
          LOTUS_PETAL_TRANSITION_DEFAULTS.escape.controlBend,
      },
      uEscapeEndBend: {
        value:
          LOTUS_PETAL_TRANSITION_DEFAULTS.escape.endBend,
      },
      uEscapeDepthLift: {
        value:
          LOTUS_PETAL_TRANSITION_DEFAULTS.escape.depthLift,
      },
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
      uDocumentAspect: { value: 1 },
    },
    vertexShader,
    fragmentShader,
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
  material.customProgramCacheKey = () =>
    "lotus-curved-escape-particles-v7-cursor-attraction";
  return material;
}

export function setLotusPetalParticleCapture(
  material,
  sourceCapture,
) {
  if (!material?.isShaderMaterial) {
    throw new TypeError(
      "Lotus particle capture requires a ShaderMaterial.",
    );
  }
  if (
    !Array.isArray(sourceCapture?.petalToLotusMatrix) ||
    sourceCapture.petalToLotusMatrix.length !== 16 ||
    sourceCapture.petalToLotusMatrix.some(
      (entry) => !Number.isFinite(entry),
    ) ||
    !Array.isArray(sourceCapture?.escapeBasis?.edgeDirection) ||
    sourceCapture.escapeBasis.edgeDirection.length !== 3 ||
    sourceCapture.escapeBasis.edgeDirection.some(
      (entry) => !Number.isFinite(entry),
    ) ||
    !Array.isArray(
      sourceCapture?.escapeBasis?.curveDirection,
    ) ||
    sourceCapture.escapeBasis.curveDirection.length !== 3 ||
    sourceCapture.escapeBasis.curveDirection.some(
      (entry) => !Number.isFinite(entry),
    ) ||
    !Array.isArray(
      sourceCapture?.escapeBasis?.depthDirection,
    ) ||
    sourceCapture.escapeBasis.depthDirection.length !== 3 ||
    sourceCapture.escapeBasis.depthDirection.some(
      (entry) => !Number.isFinite(entry),
    )
  ) {
    throw new TypeError(
      "Lotus particle capture requires finite common coordinates.",
    );
  }

  material.uniforms.uPetalToLotus.value.fromArray(
    sourceCapture.petalToLotusMatrix,
  );
  material.uniforms.uEscapeDirection.value.fromArray(
    sourceCapture.escapeBasis.edgeDirection,
  );
  material.uniforms.uEscapeCurveDirection.value.fromArray(
    sourceCapture.escapeBasis.curveDirection,
  );
  material.uniforms.uEscapeDepthDirection.value.fromArray(
    sourceCapture.escapeBasis.depthDirection,
  );
  material.userData.captureDestinationId =
    sourceCapture.destinationId;
  return true;
}

export function disposeLotusPetalParticles(geometry, material) {
  geometry?.dispose();
  material?.dispose();
}

import * as THREE from "three";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";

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

  uniform float uProgress;

  varying vec2 vPetalUv;
  varying float vParticleAlpha;
  varying float vParticleLight;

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
    float localProgress = smoothstep(
      releaseStart,
      releaseEnd,
      uProgress
    );
    float travelProgress =
      localProgress * localProgress * (3.0 - 2.0 * localProgress);

    vec3 sourceNormal = normalize(aSourceNormal);
    vec3 referenceAxis =
      abs(sourceNormal.z) < 0.92
        ? vec3(0.0, 0.0, 1.0)
        : vec3(0.0, 1.0, 0.0);
    vec3 tangent = normalize(cross(referenceAxis, sourceNormal));
    vec3 bitangent = normalize(cross(sourceNormal, tangent));

    float emergence = smoothstep(0.0, 0.08, localProgress);
    vec3 shardPosition = position * aParticleShape * emergence;
    vec3 shardNormal = normal;
    mat3 particleRotation =
      rotationZ(aParticleSpin.z * travelProgress) *
      rotationY(aParticleSpin.y * travelProgress) *
      rotationX(aParticleSpin.x * travelProgress);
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

    float travelDistance = aParticleMotion.z * travelProgress;
    vec3 particleCenter =
      aSourcePosition + aParticleDirection * travelDistance;
    particleCenter +=
      sourceNormal *
      sin(localProgress * PI) *
      aParticleMotion.z *
      0.045;

    float curlPhase = aParticleMotion.w * PI * 2.0;
    vec3 curlAxis = normalize(
      vec3(-aParticleDirection.z, 0.0, aParticleDirection.x)
    );
    particleCenter +=
      curlAxis *
      sin(curlPhase + localProgress * PI * 1.35) *
      aParticleMotion.z *
      0.035 *
      travelProgress;

    vec3 transformed = particleCenter + orientedShard;
    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    vPetalUv = aSourceUv;
    vParticleAlpha =
      emergence *
      (1.0 - smoothstep(0.84, 1.0, localProgress));
    vParticleLight =
      0.72 +
      abs(dot(orientedNormal, normalize(vec3(-0.22, 0.38, 1.0)))) *
      0.28;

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
    const releaseDuration = 0.2 + random() * 0.1;
    const releaseDelay = clamp(
      1 - tipProgress + signedRandom(random) * 0.025,
      0,
      1,
    );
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
      uProgress: { value: 0 },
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
    "lotus-tip-release-particles-v1";
  return material;
}

export function disposeLotusPetalParticles(geometry, material) {
  geometry?.dispose();
  material?.dispose();
}

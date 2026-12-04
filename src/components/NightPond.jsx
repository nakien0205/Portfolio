import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import {
  FIREFLY_HIVE,
  NIGHT_POND,
  createFireflyHive,
  stepFireflyHive,
} from "../nightPondFireflies.js";
import { Fish, Frog } from "./NightPondCreatures.jsx";

// Night Pond opening environment: a hand-painted-style countryside pond at
// night, lit by the moon and by a hive of fireflies the visitor leads.

const LIGHT_SLOTS = FIREFLY_HIVE.count + 1; // wild/hive fireflies + lead
const LEAD_SLOT = FIREFLY_HIVE.count;
const NO_RAYCAST = () => null;
const FIREFLY_COLOR = "#d9ff7d";
const LEAD_GLOW = 1.35;

const MOON_DIRECTION = new THREE.Vector3(
  ...NIGHT_POND.moonDirection,
).normalize();

// --- Shared GLSL ---------------------------------------------------------

export const NOISE_GLSL = /* glsl */ `
  float pondHash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float pondNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(pondHash(i), pondHash(i + vec2(1.0, 0.0)), u.x),
      mix(pondHash(i + vec2(0.0, 1.0)), pondHash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float pondFbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amplitude * pondNoise(p);
      p = p * 2.03 + vec2(17.1, 9.2);
      amplitude *= 0.5;
    }
    return value;
  }
`;

export const FIREFLY_LIGHT_GLSL = /* glsl */ `
  uniform vec4 uFireflies[${LIGHT_SLOTS}];
  uniform vec3 uFireflyColor;

  float fireflyLight(vec3 p, float falloff) {
    float sum = 0.0;
    for (int i = 0; i < ${LIGHT_SLOTS}; i++) {
      vec4 fly = uFireflies[i];
      vec3 d = p - fly.xyz;
      sum += fly.w / (1.0 + dot(d, d) * falloff);
    }
    return sum;
  }
`;

const PAINTED_VERTEX = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>

  uniform float uTime;
  uniform float uSwayAmount;
  uniform float uSwayReference;
  uniform float uGroundY;

  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;
  varying vec2 vUv;
  varying float vLocalHeight;

  void main() {
    mat4 model = modelMatrix;
    #ifdef USE_INSTANCING
      model = modelMatrix * instanceMatrix;
    #endif

    vec4 world = model * vec4(position, 1.0);
    float height = max(world.y - uGroundY, 0.0) / uSwayReference;
    float sway = height * height * uSwayAmount;
    world.x += sway * sin(uTime * 1.25 + world.x * 1.6 + world.z * 1.1);
    world.z += sway * 0.45 * cos(uTime * 0.95 + world.x * 1.2);

    vWorldPosition = world.xyz;
    vWorldNormal = normalize(mat3(model) * normal);
    vUv = uv;
    vLocalHeight = position.y;

    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const PAINTED_FRAGMENT = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>

  uniform vec3 uShadowColor;
  uniform vec3 uLitColor;
  uniform vec3 uHighlightColor;
  uniform vec3 uMoonDirection;
  uniform float uNoiseScale;
  uniform float uTipLight;
  uniform float uVeins;
  uniform float uShore;
  uniform float uFireflyResponse;
  uniform vec2 uPondCenter;
  uniform vec2 uPondRadius;

  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;
  varying vec2 vUv;
  varying float vLocalHeight;

  ${NOISE_GLSL}
  ${FIREFLY_LIGHT_GLSL}

  void main() {
    vec3 normal = normalize(vWorldNormal);
    if (!gl_FrontFacing) {
      normal = -normal;
    }

    vec2 brushCoord = vWorldPosition.xz * uNoiseScale + vWorldPosition.y * uNoiseScale * 0.6;
    float brush = pondFbm(brushCoord);
    float detail = pondNoise(brushCoord * 3.7);

    // Soft painted terminator: wrapped light with a brushy, uneven edge.
    float wrap = dot(normal, uMoonDirection) * 0.5 + 0.5;
    float lit = smoothstep(0.4, 0.64, wrap + (brush - 0.5) * 0.34);
    float highlight = smoothstep(0.8, 0.93, wrap + (detail - 0.5) * 0.18);

    vec3 color = mix(uShadowColor, uLitColor, lit);
    color = mix(color, uHighlightColor, highlight * 0.55);
    color *= 0.84 + brush * 0.3;

    // Lighter tips on grass and reeds.
    color = mix(color, uHighlightColor, uTipLight * clamp(vLocalHeight, 0.0, 1.0) * 0.55);

    // Lily pad veins and rim.
    if (uVeins > 0.0) {
      vec2 centered = vUv - 0.5;
      float radius = length(centered);
      float angle = atan(centered.y, centered.x);
      float vein = smoothstep(0.9, 1.0, abs(sin(angle * 8.0))) * smoothstep(0.06, 0.3, radius);
      color *= 1.0 - vein * 0.16 * uVeins;
      color = mix(color, uHighlightColor, smoothstep(0.43, 0.5, radius) * 0.35 * uVeins);
    }

    // Wet, darker ground right at the waterline.
    if (uShore > 0.0) {
      vec2 pondCoord = (vWorldPosition.xz - uPondCenter) / uPondRadius;
      float pondDistance = length(pondCoord);
      color *= mix(1.0, 0.55, uShore * (1.0 - smoothstep(1.0, 1.18, pondDistance)));
    }

    float glow = fireflyLight(vWorldPosition, 14.0);
    color += uFireflyColor * glow * uFireflyResponse * (0.35 + lit * 0.4);

    gl_FragColor = vec4(color, 1.0);
    #include <fog_fragment>
    #include <colorspace_fragment>
  }
`;

const WATER_FRAGMENT = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>

  uniform float uTime;
  uniform float uWaterY;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSkyColor;
  uniform vec3 uMoonColor;
  uniform vec3 uMoonDirection;
  uniform vec2 uPondCenter;
  uniform vec2 uPondRadius;

  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;
  varying vec2 vUv;
  varying float vLocalHeight;

  ${NOISE_GLSL}
  ${FIREFLY_LIGHT_GLSL}

  void main() {
    vec2 p = vWorldPosition.xz;
    vec3 viewDirection = normalize(cameraPosition - vWorldPosition);

    float waveA = pondFbm(p * 1.2 + vec2(uTime * 0.045, uTime * 0.03));
    float waveB = pondFbm(p * 3.0 - vec2(uTime * 0.06, -uTime * 0.04));
    vec3 normal = normalize(vec3(
      (waveA - 0.5) * 0.16 + (waveB - 0.5) * 0.07,
      1.0,
      (waveB - 0.5) * 0.16
    ));

    vec2 pondCoord = (p - uPondCenter) / uPondRadius;
    float pondDistance = length(pondCoord);

    float fresnel = pow(1.0 - max(dot(viewDirection, normal), 0.0), 3.0);
    vec3 color = mix(uDeepColor, uShallowColor, smoothstep(0.15, 1.0, pondDistance) * 0.55);
    color = mix(color, uSkyColor, fresnel * 0.75);
    color *= 0.9 + waveA * 0.2;

    // Moon reflection, broken into painted horizontal strokes.
    vec3 reflected = reflect(-viewDirection, normal);
    float moonAlign = dot(reflected, uMoonDirection);
    float moonHalo = smoothstep(0.955, 1.0, moonAlign) * 0.16;
    float moonCore = smoothstep(0.986, 0.999, moonAlign) * 0.6;
    float strokes = smoothstep(0.42, 0.68, pondFbm(vec2(p.x * 1.6, p.y * 8.0) + vec2(uTime * 0.08, 0.0)));
    color += uMoonColor * (moonHalo + moonCore * (0.35 + strokes * 0.9));

    // Reflected stars.
    vec3 calmReflected = reflect(-viewDirection, vec3(0.0, 1.0, 0.0));
    vec2 starCoord = calmReflected.xz / max(calmReflected.y, 0.2) * 5.5 + (waveA - 0.5) * 0.15;
    vec2 starCell = floor(starCoord);
    float starSeed = pondHash(starCell);
    float starShape = smoothstep(0.09, 0.0, length(fract(starCoord) - 0.5));
    float twinkle = 0.55 + 0.45 * sin(uTime * 1.7 + starSeed * 40.0);
    color += step(0.955, starSeed) * starShape * twinkle * 0.42 * vec3(0.82, 0.9, 1.0);

    // Firefly light pooled on the water, plus each firefly's reflection.
    float glow = 0.0;
    for (int i = 0; i < ${LIGHT_SLOTS}; i++) {
      vec4 fly = uFireflies[i];
      if (fly.w <= 0.0) {
        continue;
      }
      float height = max(fly.y - uWaterY, 0.02);
      vec2 under = p - fly.xz;
      glow += fly.w * exp(-dot(under, under) * 5.0 / (0.15 + height)) * 0.32;

      vec3 mirrored = vec3(fly.x, 2.0 * uWaterY - fly.y, fly.z);
      float t = (cameraPosition.y - uWaterY) / max(cameraPosition.y - mirrored.y, 0.001);
      vec2 reflectionPoint = cameraPosition.xz + (mirrored.xz - cameraPosition.xz) * t;
      vec2 offset = p - reflectionPoint;
      offset.x += (waveB - 0.5) * 0.05;
      offset.y *= 0.4;
      glow += fly.w * exp(-dot(offset, offset) * 1100.0) * 1.6;
    }
    color += uFireflyColor * glow;

    // Darker water at the banks.
    color *= mix(1.0, 0.5, smoothstep(0.8, 1.0, pondDistance));

    gl_FragColor = vec4(color, 1.0);
    #include <fog_fragment>
    #include <colorspace_fragment>
  }
`;

const FIREFLY_VERTEX = /* glsl */ `
  attribute float aGlow;
  attribute float aSize;
  uniform float uPixelRatio;
  varying float vGlow;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aSize * uPixelRatio * 560.0 / max(-mvPosition.z, 0.1);
    vGlow = aGlow;
  }
`;

const FIREFLY_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uCoreColor;
  varying float vGlow;

  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) {
      discard;
    }
    float core = smoothstep(0.16, 0.0, d);
    float halo = exp(-d * d * 4.5) * 0.75;
    vec3 color = mix(uColor, uCoreColor, core);
    gl_FragColor = vec4(color * (core + halo) * vGlow, 1.0);
  }
`;

// --- Geometry helpers ------------------------------------------------------

function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pondRadiusAt(angle) {
  return 1 + 0.045 * Math.sin(angle * 3 + 1) + 0.03 * Math.sin(angle * 5 + 2.2);
}

function pondPoint(angle, scale = 1) {
  const radius = pondRadiusAt(angle) * scale;
  return [
    NIGHT_POND.pondCenterX + Math.cos(angle) * radius * NIGHT_POND.pondRadiusX,
    NIGHT_POND.pondCenterZ + Math.sin(angle) * radius * NIGHT_POND.pondRadiusZ,
  ];
}

// Shapes are built in (x, -z) so rotateX(-PI/2) lays them flat at +z.
function createPondPath(target, scale = 1, segments = 128) {
  for (let index = 0; index <= segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    const [x, z] = pondPoint(angle, scale);
    if (index === 0) {
      target.moveTo(x, -z);
    } else {
      target.lineTo(x, -z);
    }
  }
  return target;
}

function createWaterGeometry() {
  const shape = createPondPath(new THREE.Shape(), 1.01);
  const geometry = new THREE.ShapeGeometry(shape, 8);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

function createGroundGeometry() {
  const shape = new THREE.Shape();
  // Reaches far behind the pond so the launch site has a horizon.
  shape.moveTo(-60, 70);
  shape.lineTo(60, 70);
  shape.lineTo(60, -9);
  shape.lineTo(-60, -9);
  shape.lineTo(-60, 70);
  shape.holes.push(createPondPath(new THREE.Path(), 1));
  const geometry = new THREE.ShapeGeometry(shape, 12);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

function createBladeGeometry() {
  // A tapered, slightly bent blade, 1 unit tall, standing on y = 0.
  const segments = 4;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  for (let index = 0; index <= segments; index += 1) {
    const t = index / segments;
    const width = 0.045 * (1 - t * 0.92);
    const bend = t * t * 0.18;
    positions.push(-width, t, bend, width, t, bend);
    normals.push(0, 0.55, 0.84, 0, 0.55, 0.84);
    uvs.push(0, t, 1, t);
    if (index < segments) {
      const base = index * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

function createRockGeometry() {
  const geometry = mergeVertices(new THREE.IcosahedronGeometry(1, 3));
  const position = geometry.attributes.position;
  const vertex = new THREE.Vector3();
  for (let index = 0; index < position.count; index += 1) {
    vertex.fromBufferAttribute(position, index);
    const bump =
      1 +
      0.12 * Math.sin(vertex.x * 3.1 + vertex.y * 1.7) +
      0.08 * Math.sin(vertex.z * 4.3 - vertex.x * 2.2);
    vertex.multiplyScalar(bump);
    vertex.y = vertex.y > 0 ? vertex.y : vertex.y * 0.4;
    position.setXYZ(index, vertex.x, vertex.y, vertex.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createLilyPadGeometry() {
  const notch = 0.42;
  const geometry = new THREE.CircleGeometry(1, 48, notch / 2, Math.PI * 2 - notch);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

const tempObject = new THREE.Object3D();

function buildMatrices(placements) {
  return placements.map(({ x, y, z, rotationY = 0, rotationX = 0, rotationZ = 0, sx, sy, sz }) => {
    tempObject.position.set(x, y, z);
    tempObject.rotation.set(rotationX, rotationY, rotationZ);
    tempObject.scale.set(sx, sy ?? sx, sz ?? sx);
    tempObject.updateMatrix();
    return tempObject.matrix.clone();
  });
}

function createRockPlacements(random) {
  const placements = [];
  const count = 46;
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2 + (random() - 0.5) * 0.08;
    // Leave a few gaps in the rim so it doesn't read as a fence.
    if (index % 9 === 4) {
      continue;
    }
    const [x, z] = pondPoint(angle, 1.02 + random() * 0.05);
    const size = 0.16 + random() * 0.24 + (index % 7 === 0 ? 0.14 : 0);
    placements.push({
      x,
      y: NIGHT_POND.groundY - size * 0.15,
      z,
      rotationY: random() * Math.PI * 2,
      sx: size * (1 + random() * 0.4),
      sy: size * (0.55 + random() * 0.25),
      sz: size,
    });
  }
  return placements;
}

function createGrassPlacements(random) {
  const placements = [];
  const clumps = 260;
  for (let clump = 0; clump < clumps; clump += 1) {
    const angle = random() * Math.PI * 2;
    const ring = 1.06 + Math.pow(random(), 1.6) * 0.55;
    const [cx, cz] = pondPoint(angle, ring);
    const blades = 9 + Math.floor(random() * 9);
    for (let blade = 0; blade < blades; blade += 1) {
      const spread = 0.12 + random() * 0.08;
      placements.push({
        x: cx + (random() - 0.5) * spread * 2,
        y: NIGHT_POND.groundY,
        z: cz + (random() - 0.5) * spread,
        rotationY: random() * Math.PI * 2,
        rotationX: (random() - 0.5) * 0.35,
        sx: 0.7 + random() * 0.6,
        sy: 0.12 + random() * 0.22,
        sz: 1,
      });
    }
  }
  return placements;
}

const REED_CLUSTERS = [
  { angle: -Math.PI * 0.8, count: 24 },
  { angle: -Math.PI * 0.5, count: 30 },
  { angle: -Math.PI * 0.2, count: 26 },
];

function createReedPlacements(random) {
  const reeds = [];
  const heads = [];
  for (const cluster of REED_CLUSTERS) {
    const [cx, cz] = pondPoint(cluster.angle, 1.08);
    for (let index = 0; index < cluster.count; index += 1) {
      const height = 0.6 + random() * 0.75;
      const x = cx + (random() - 0.5) * 0.7;
      const z = cz + (random() - 0.5) * 0.3;
      const lean = (random() - 0.5) * 0.3;
      reeds.push({
        x,
        y: NIGHT_POND.groundY,
        z,
        rotationY: random() * Math.PI * 2,
        rotationZ: lean,
        sx: 1.2 + random() * 0.6,
        sy: height,
        sz: 1,
      });
      if (index % 3 === 0) {
        heads.push({
          x: x - Math.sin(lean) * height * 0.92,
          y: NIGHT_POND.groundY + height * 0.92,
          z,
          rotationZ: lean,
          sx: 0.035,
          sy: 0.11,
          sz: 0.035,
        });
      }
    }
  }
  return { reeds, heads };
}

const LILY_PADS = [
  // Left cluster (sketch: upper and lower left).
  { x: -3.58, z: -1.73, size: 0.42, rotationY: 2.1 },
  { x: -2.79, z: -2.12, size: 0.26, rotationY: 4.0 },
  { x: -4.09, z: 0.49, size: 0.5, rotationY: 1.2 },
  { x: -3.19, z: 1.0, size: 0.3, rotationY: 5.2 },
  { x: -4.68, z: -0.75, size: 0.24, rotationY: 3.3 },
  // Right: large pad for the frog (Pass 2), with small neighbours.
  { x: 3.31, z: 0.55, size: 0.6, rotationY: 3.7 },
  { x: 4.36, z: -0.36, size: 0.28, rotationY: 0.4 },
  { x: 2.27, z: 1.27, size: 0.22, rotationY: 2.6 },
  // Scattered.
  { x: 1.43, z: -2.18, size: 0.3, rotationY: 1.9 },
  { x: -1.3, z: -2.57, size: 0.22, rotationY: 5.9 },
  { x: -1.69, z: 1.13, size: 0.26, rotationY: 0.9 },
];

// --- Materials ---------------------------------------------------------------

function createSharedUniforms() {
  const fireflies = Array.from({ length: LIGHT_SLOTS }, () => new THREE.Vector4(0, -10, 0, 0));
  return {
    uTime: { value: 0 },
    uMoonDirection: { value: MOON_DIRECTION.clone() },
    uFireflies: { value: fireflies },
    uFireflyColor: { value: new THREE.Color(FIREFLY_COLOR) },
    uPondCenter: { value: new THREE.Vector2(NIGHT_POND.pondCenterX, NIGHT_POND.pondCenterZ) },
    uPondRadius: { value: new THREE.Vector2(NIGHT_POND.pondRadiusX, NIGHT_POND.pondRadiusZ) },
    uGroundY: { value: NIGHT_POND.groundY },
    uWaterY: { value: NIGHT_POND.waterY },
  };
}

// One set of shared uniforms (time, moon, firefly lights) for every painted
// material in the scene, so everything is lit by the same fireflies.
let sharedUniforms = null;
export function getNightPondSharedUniforms() {
  if (sharedUniforms === null) {
    sharedUniforms = createSharedUniforms();
  }
  return sharedUniforms;
}

export function createPaintedMaterial(shared, options) {
  return new THREE.ShaderMaterial({
    vertexShader: PAINTED_VERTEX,
    fragmentShader: PAINTED_FRAGMENT,
    fog: true,
    side: options.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      ...THREE.UniformsLib.fog,
      ...shared,
      uShadowColor: { value: new THREE.Color(options.shadow) },
      uLitColor: { value: new THREE.Color(options.lit) },
      uHighlightColor: { value: new THREE.Color(options.highlight) },
      uNoiseScale: { value: options.noiseScale ?? 1.2 },
      uTipLight: { value: options.tipLight ?? 0 },
      uVeins: { value: options.veins ?? 0 },
      uShore: { value: options.shore ?? 0 },
      uFireflyResponse: { value: options.fireflyResponse ?? 1 },
      uSwayAmount: { value: options.swayAmount ?? 0 },
      uSwayReference: { value: options.swayReference ?? 1 },
    },
  });
}

function createWaterMaterial(shared) {
  return new THREE.ShaderMaterial({
    vertexShader: PAINTED_VERTEX,
    fragmentShader: WATER_FRAGMENT,
    fog: true,
    uniforms: {
      ...THREE.UniformsLib.fog,
      ...shared,
      uSwayAmount: { value: 0 },
      uSwayReference: { value: 1 },
      uDeepColor: { value: new THREE.Color("#0b1d3a") },
      uShallowColor: { value: new THREE.Color("#163a57") },
      uSkyColor: { value: new THREE.Color("#2e4f7c") },
      uMoonColor: { value: new THREE.Color("#e9efd8") },
    },
  });
}

// --- Components ----------------------------------------------------------------

function InstancedPainted({ geometry, material, matrices, name }) {
  const meshRef = useRef(null);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) {
      return;
    }
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);

  return (
    <instancedMesh
      ref={meshRef}
      name={name}
      args={[geometry, material, matrices.length]}
      raycast={NO_RAYCAST}
      frustumCulled={false}
    />
  );
}

function useNightPondAssets() {
  const assets = useMemo(() => {
    const random = createRandom(7);
    const shared = getNightPondSharedUniforms();
    const bladeGeometry = createBladeGeometry();
    const reedLayout = createReedPlacements(random);

    const result = {
      shared,
      makePainted: (options) => createPaintedMaterial(shared, options),
      glsl: { lightSlots: LIGHT_SLOTS, noise: NOISE_GLSL, fireflyLight: FIREFLY_LIGHT_GLSL },
      waterGeometry: createWaterGeometry(),
      groundGeometry: createGroundGeometry(),
      bladeGeometry,
      rockGeometry: createRockGeometry(),
      padGeometry: createLilyPadGeometry(),
      headGeometry: new THREE.CapsuleGeometry(1, 1.4, 4, 10),
      waterMaterial: createWaterMaterial(shared),
      groundMaterial: createPaintedMaterial(shared, {
        shadow: "#0a1a24",
        lit: "#16352f",
        highlight: "#2f5a49",
        noiseScale: 0.7,
        shore: 1,
        fireflyResponse: 0.8,
      }),
      rockMaterial: createPaintedMaterial(shared, {
        shadow: "#141b2e",
        lit: "#3c4964",
        highlight: "#8494b3",
        noiseScale: 2.4,
      }),
      padMaterial: createPaintedMaterial(shared, {
        shadow: "#0b211f",
        lit: "#1d4430",
        highlight: "#4a7746",
        noiseScale: 2.2,
        veins: 1,
        doubleSided: true,
      }),
      grassMaterial: createPaintedMaterial(shared, {
        shadow: "#08181b",
        lit: "#1d4236",
        highlight: "#4f7f55",
        noiseScale: 1.8,
        tipLight: 1,
        swayAmount: 0.05,
        swayReference: 0.35,
        doubleSided: true,
      }),
      reedMaterial: createPaintedMaterial(shared, {
        shadow: "#0b1a19",
        lit: "#2a4a35",
        highlight: "#6f8f5a",
        noiseScale: 1.5,
        tipLight: 1,
        swayAmount: 0.07,
        swayReference: 1.2,
        doubleSided: true,
      }),
      headMaterial: createPaintedMaterial(shared, {
        shadow: "#1d120f",
        lit: "#4a3226",
        highlight: "#8a6247",
        noiseScale: 6,
        swayAmount: 0.07,
        swayReference: 1.2,
      }),
      rockMatrices: buildMatrices(createRockPlacements(random)),
      grassMatrices: buildMatrices(createGrassPlacements(random)),
      reedMatrices: buildMatrices(reedLayout.reeds),
      headMatrices: buildMatrices(reedLayout.heads),
      padMatrices: buildMatrices(
        LILY_PADS.map((pad) => ({
          x: pad.x,
          y: NIGHT_POND.waterY + 0.006,
          z: pad.z,
          rotationY: pad.rotationY,
          sx: pad.size * 1.3,
        })),
      ),
    };
    return result;
  }, []);

  useEffect(
    () => () => {
      Object.values(assets).forEach((asset) => {
        if (asset && typeof asset.dispose === "function") {
          asset.dispose();
        }
      });
    },
    [assets],
  );

  return assets;
}

function Fireflies({ hiveRef, leadRef }) {
  const pixelRatio = useThree((state) => state.viewport.dpr);
  const { geometry, material } = useMemo(() => {
    const count = LIGHT_SLOTS;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute("aGlow", new THREE.BufferAttribute(new Float32Array(count), 1));
    const sizes = new Float32Array(count);
    for (let index = 0; index < count; index += 1) {
      sizes[index] = index === LEAD_SLOT ? 0.95 : 0.55 + ((index * 37) % 11) / 40;
    }
    geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    const material = new THREE.ShaderMaterial({
      vertexShader: FIREFLY_VERTEX,
      fragmentShader: FIREFLY_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: 1 },
        uColor: { value: new THREE.Color(FIREFLY_COLOR) },
        uCoreColor: { value: new THREE.Color("#fffbe3") },
      },
    });
    return { geometry, material };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    const hive = hiveRef.current;
    const lead = leadRef.current;
    const position = geometry.attributes.position;
    const glow = geometry.attributes.aGlow;
    position.array.set(hive.positions, 0);
    glow.array.set(hive.glows, 0);
    position.setXYZ(LEAD_SLOT, lead.position.x, lead.position.y, lead.position.z);
    glow.setX(LEAD_SLOT, lead.strength * LEAD_GLOW);
    position.needsUpdate = true;
    glow.needsUpdate = true;
    material.uniforms.uPixelRatio.value = pixelRatio;
  });

  return (
    <points
      name="night-pond-fireflies"
      geometry={geometry}
      material={material}
      frustumCulled={false}
      raycast={NO_RAYCAST}
      renderOrder={4}
    />
  );
}

export default function NightPond({ runtimeRef, sceneRetired }) {
  const assets = useNightPondAssets();
  const camera = useThree((state) => state.camera);
  const hiveRef = useRef(null);
  if (hiveRef.current === null) {
    hiveRef.current = createFireflyHive();
  }
  const leadRef = useRef({ position: new THREE.Vector3(0, -10, 0), strength: 0 });
  const hiveLightRef = useRef(null);
  const circleRef = useRef(null);
  const pointerTools = useMemo(
    () => ({
      raycaster: new THREE.Raycaster(),
      ndc: new THREE.Vector2(),
      plane: new THREE.Plane(
        new THREE.Vector3(0, 1, 0),
        -(NIGHT_POND.waterY + NIGHT_POND.cursorHoverHeight),
      ),
      hit: new THREE.Vector3(),
    }),
    [],
  );

  useFrame((state, rawDelta) => {
    if (sceneRetired) {
      return;
    }
    const delta = Math.min(rawDelta, 0.05);
    const runtime = runtimeRef.current;
    const hive = hiveRef.current;
    const lead = leadRef.current;
    const { shared } = assets;

    // Cursor position on the hover plane above the water.
    const pointerActive = runtime.pointerInputActive > 0.5;
    let input = null;
    if (pointerActive) {
      pointerTools.ndc.set(runtime.pointerTargetX, runtime.pointerTargetY);
      pointerTools.raycaster.setFromCamera(pointerTools.ndc, camera);
      const hit = pointerTools.raycaster.ray.intersectPlane(pointerTools.plane, pointerTools.hit);
      if (hit) {
        input = { active: true, x: hit.x, y: hit.y, z: hit.z };
        lead.position.copy(hit);
      }
    }
    lead.strength = THREE.MathUtils.damp(lead.strength, input ? 1 : 0, input ? 10 : 4, delta);

    stepFireflyHive(hive, delta, input ?? { active: false });

    shared.uTime.value += delta;
    const lights = shared.uFireflies.value;
    for (let index = 0; index < FIREFLY_HIVE.count; index += 1) {
      lights[index].set(
        hive.positions[index * 3],
        hive.positions[index * 3 + 1],
        hive.positions[index * 3 + 2],
        hive.glows[index] * 0.06,
      );
    }
    lights[LEAD_SLOT].set(lead.position.x, lead.position.y, lead.position.z, lead.strength * 0.1);

    const circle = circleRef.current;
    if (circle) {
      circle.visible = FIREFLY_HIVE.showGatherCircle && lead.strength > 0.02;
      circle.position.copy(lead.position);
      circle.material.opacity = 0.45 * lead.strength;
    }

    // One warm point light follows the hive.
    const light = hiveLightRef.current;
    if (light) {
      const target = hive.recruitedCount > 0 ? hive.centroid : lead.position;
      light.position.set(target.x, target.y + 0.1, target.z);
      const hiveStrength = Math.min(1, hive.recruitedCount / 18);
      light.intensity = THREE.MathUtils.damp(
        light.intensity,
        hiveStrength * 1.6 + lead.strength * 0.35,
        4,
        delta,
      );
    }

    state.invalidate();
  });

  return (
    <group name="night-pond" visible={!sceneRetired}>
      <ambientLight color="#3d5784" intensity={0.55} />
      <directionalLight
        color="#c3d4f7"
        intensity={1.05}
        position={[MOON_DIRECTION.x * 6, MOON_DIRECTION.y * 6, MOON_DIRECTION.z * 6]}
      />
      {/* Soft cool fill over the middle of the pond. */}
      <pointLight
        color="#d8dcff"
        intensity={0.9}
        distance={3.2}
        decay={1.4}
        position={[0, 0.7, 0.9]}
      />
      <pointLight
        ref={hiveLightRef}
        color={FIREFLY_COLOR}
        intensity={0}
        distance={2.6}
        decay={1.6}
      />

      <mesh
        name="night-pond-ground"
        geometry={assets.groundGeometry}
        material={assets.groundMaterial}
        position={[0, NIGHT_POND.groundY, 0]}
        raycast={NO_RAYCAST}
      />
      <mesh
        name="night-pond-water"
        geometry={assets.waterGeometry}
        material={assets.waterMaterial}
        position={[0, NIGHT_POND.waterY, 0]}
        raycast={NO_RAYCAST}
      />
      <InstancedPainted
        name="night-pond-lily-pads"
        geometry={assets.padGeometry}
        material={assets.padMaterial}
        matrices={assets.padMatrices}
      />
      <InstancedPainted
        name="night-pond-rocks"
        geometry={assets.rockGeometry}
        material={assets.rockMaterial}
        matrices={assets.rockMatrices}
      />
      <InstancedPainted
        name="night-pond-grass"
        geometry={assets.bladeGeometry}
        material={assets.grassMaterial}
        matrices={assets.grassMatrices}
      />
      <InstancedPainted
        name="night-pond-reeds"
        geometry={assets.bladeGeometry}
        material={assets.reedMaterial}
        matrices={assets.reedMatrices}
      />
      <InstancedPainted
        name="night-pond-cattails"
        geometry={assets.headGeometry}
        material={assets.headMaterial}
        matrices={assets.headMatrices}
      />
      <Frog
        makePainted={assets.makePainted}
        hiveRef={hiveRef}
        leadRef={leadRef}
        runtimeRef={runtimeRef}
        sceneRetired={sceneRetired}
      />
      <Fish
        shared={assets.shared}
        glsl={assets.glsl}
        hiveRef={hiveRef}
        sceneRetired={sceneRetired}
      />
      <Fireflies hiveRef={hiveRef} leadRef={leadRef} />
      {FIREFLY_HIVE.showGatherCircle ? (
        <mesh
          ref={circleRef}
          name="night-pond-gather-circle"
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          raycast={NO_RAYCAST}
          renderOrder={5}
        >
          <ringGeometry
            args={[FIREFLY_HIVE.recruitRadius - 0.02, FIREFLY_HIVE.recruitRadius, 96]}
          />
          <meshBasicMaterial
            color="#f3ffc4"
            transparent
            opacity={0}
            depthTest={false}
            depthWrite={false}
            fog={false}
            toneMapped={false}
          />
        </mesh>
      ) : null}
    </group>
  );
}

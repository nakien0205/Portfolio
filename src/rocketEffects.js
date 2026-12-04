import * as THREE from "three";

// Materials and geometry builders for the launch site: soft engine flames,
// camera-facing smoke puffs, a radial glow texture and open lattice towers.

const NOISE_GLSL = /* glsl */ `
  float fxHash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float fxNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(fxHash(i), fxHash(i + vec2(1.0, 0.0)), u.x),
      mix(fxHash(i + vec2(0.0, 1.0)), fxHash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
`;

// --- Flame -------------------------------------------------------------------

const FLAME_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDirection;

  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDirection = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const FLAME_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSeed;
  uniform float uEdge;
  uniform vec3 uHotColor;
  uniform vec3 uMidColor;
  uniform vec3 uCoolColor;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDirection;

  ${NOISE_GLSL}

  void main() {
    // Cone uv.y: 0 at the nozzle, 1 at the tip.
    float t = vUv.y;
    float flicker = fxNoise(vec2(vUv.x * 7.0 + uSeed, t * 5.0 - uTime * 14.0));
    float flickerFine = fxNoise(vec2(vUv.x * 19.0 - uSeed, t * 11.0 - uTime * 23.0));
    float n = flicker * 0.65 + flickerFine * 0.35;

    // Soft silhouette: fade where the surface turns away from the viewer.
    float facing = abs(dot(normalize(vNormal), normalize(vViewDirection)));
    float edge = smoothstep(0.0, uEdge, facing);

    float body = (1.0 - smoothstep(0.35 + n * 0.35, 1.0, t)) * edge;
    vec3 color = mix(uHotColor, uMidColor, smoothstep(0.0, 0.35, t));
    color = mix(color, uCoolColor, smoothstep(0.3, 0.85, t + (n - 0.5) * 0.2));

    float alpha = body * (0.65 + n * 0.5) * uIntensity;
    gl_FragColor = vec4(color, alpha);
  }
`;

// `edge` widens the soft silhouette (1 = softest); `colors` overrides the
// nozzle-to-tip colours.
export function createFlameMaterial({ hot = false, seed = 0, edge = 0.75, colors } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: FLAME_VERTEX,
    fragmentShader: FLAME_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uSeed: { value: seed },
      uEdge: { value: edge },
      uHotColor: { value: new THREE.Color(colors?.hot ?? (hot ? "#ffffff" : "#fff4d6")) },
      uMidColor: { value: new THREE.Color(colors?.mid ?? (hot ? "#fff0b8" : "#ffb04a")) },
      uCoolColor: { value: new THREE.Color(colors?.cool ?? (hot ? "#ffb04a" : "#d8461c")) },
    },
  });
}

// --- Smoke -------------------------------------------------------------------

const SMOKE_VERTEX = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>

  attribute vec3 aOffset;
  attribute float aSize;
  attribute float aSeed;
  attribute float aAlpha;

  varying vec2 vUv;
  varying float vSeed;
  varying float vAlpha;

  void main() {
    vUv = uv;
    vSeed = aSeed;
    vAlpha = aAlpha;
    vec4 mvPosition = modelViewMatrix * vec4(aOffset, 1.0);
    // Camera-facing quad, slowly turning so puffs seem to roll.
    float angle = aSeed * 6.2831;
    mat2 spin = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
    mvPosition.xy += spin * position.xy * aSize;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const SMOKE_FRAGMENT = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>

  uniform float uOpacity;
  uniform float uWarm;
  uniform vec3 uShadowColor;
  uniform vec3 uLitColor;
  uniform vec3 uWarmColor;

  varying vec2 vUv;
  varying float vSeed;
  varying float vAlpha;

  ${NOISE_GLSL}

  void main() {
    vec2 centred = vUv - 0.5;
    float d = length(centred) * 2.0;
    float n = fxNoise(vUv * 3.2 + vSeed * 17.0) * 0.6 + fxNoise(vUv * 7.5 - vSeed * 9.0) * 0.4;
    float shape = 1.0 - smoothstep(0.35 + n * 0.3, 1.0, d);
    if (shape <= 0.001) {
      discard;
    }

    // Lit from above by the floodlights; warmed from below by the engines.
    float up = clamp(0.5 - centred.y, 0.0, 1.0);
    vec3 color = mix(uLitColor, uShadowColor, up * 0.7 + n * 0.25);
    color = mix(color, uWarmColor, uWarm * up * up * 1.2);

    gl_FragColor = vec4(color, shape * uOpacity * vAlpha);
    #include <fog_fragment>
  }
`;

export function createSmokeSystem(count) {
  const base = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.setAttribute("position", base.getAttribute("position"));
  geometry.setAttribute("uv", base.getAttribute("uv"));
  geometry.setAttribute(
    "aOffset",
    new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3),
  );
  geometry.setAttribute(
    "aSize",
    new THREE.InstancedBufferAttribute(new Float32Array(count), 1),
  );
  geometry.setAttribute(
    "aAlpha",
    new THREE.InstancedBufferAttribute(new Float32Array(count), 1),
  );
  const seeds = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    seeds[index] = ((index * 0.61803398875) % 1 + 1) % 1;
  }
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
  geometry.instanceCount = count;

  const material = new THREE.ShaderMaterial({
    vertexShader: SMOKE_VERTEX,
    fragmentShader: SMOKE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uOpacity: { value: 0 },
      uWarm: { value: 0 },
      uShadowColor: { value: new THREE.Color("#5b6378") },
      uLitColor: { value: new THREE.Color("#c3cad9") },
      uWarmColor: { value: new THREE.Color("#ffb070") },
    },
  });

  return { geometry, material };
}

// --- Glow --------------------------------------------------------------------

export function createGlowTexture() {
  const size = 128;
  const canvas = globalThis.document?.createElement("canvas");
  if (!canvas) {
    return null;
  }
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2,
  );
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.2, "rgba(255,255,255,0.55)");
  gradient.addColorStop(0.5, "rgba(255,255,255,0.15)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createGlowMaterial(texture, color) {
  return new THREE.SpriteMaterial({
    map: texture,
    color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    fog: false,
  });
}

// --- Lattice towers ----------------------------------------------------------

const X_AXIS = new THREE.Vector3(1, 0, 0);
const beamObject = new THREE.Object3D();
const beamDirection = new THREE.Vector3();

function beamMatrix(start, end, thickness) {
  beamDirection.subVectors(end, start);
  const length = beamDirection.length();
  beamDirection.normalize();
  beamObject.position.addVectors(start, end).multiplyScalar(0.5);
  beamObject.quaternion.setFromUnitVectors(X_AXIS, beamDirection);
  beamObject.scale.set(length, thickness, thickness);
  beamObject.updateMatrix();
  return beamObject.matrix.clone();
}

// Matrices for a unit box, forming an open square steel tower: four corner
// posts, a ring of beams at each level and alternating braces on every face.
export function createLatticeTowerMatrices({
  x,
  z,
  width,
  height,
  levels,
  post = 0.035,
  beam = 0.018,
}) {
  const matrices = [];
  const h = width / 2;
  const corners = [
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
  ];
  const point = (cx, y, cz) => new THREE.Vector3(x + cx, y, z + cz);

  for (const [cx, cz] of corners) {
    matrices.push(beamMatrix(point(cx, 0, cz), point(cx, height, cz), post));
  }

  const step = height / levels;
  for (let level = 0; level <= levels; level += 1) {
    const y = level * step;
    for (let side = 0; side < 4; side += 1) {
      const [ax, az] = corners[side];
      const [bx, bz] = corners[(side + 1) % 4];
      matrices.push(beamMatrix(point(ax, y, az), point(bx, y, bz), beam));
      if (level < levels) {
        const flip = (level + side) % 2 === 0;
        matrices.push(
          beamMatrix(
            point(flip ? ax : bx, y, flip ? az : bz),
            point(flip ? bx : ax, y + step, flip ? bz : az),
            beam * 0.8,
          ),
        );
      }
    }
  }
  return matrices;
}

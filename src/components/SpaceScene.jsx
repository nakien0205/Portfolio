import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { createPaintedMaterial, getNightPondSharedUniforms } from "./NightPond.jsx";
import {
  NOZZLE_HEIGHT,
  ROCKET_PAINT,
  UPPER_STAGE,
  UpperStageBody,
  UpperStageEngine,
  VacuumPlume,
  createUpperStageEngineGeometries,
  createUpperStageGeometries,
  createVacuumPlumeMaterials,
} from "./RocketUpperStage.jsx";
import { createGlowMaterial, createGlowTexture } from "../rocketEffects.js";
import {
  CAMERA_SHOT,
  ROCKET_PHASE,
  SPACE_SET,
  SPACE_SUN_DIRECTION,
  VOYAGE_PLANETS,
  VOYAGE_SET,
  canDiveIntoSun,
  getCameraShot,
  getSpaceRocketPosition,
  getVoyageRocketHeading,
  getVoyageRocketPosition,
  getVoyageSunScale,
  isSpaceShot,
} from "../rocketJourney.js";

// The space set (spec: rocket-launch/00-spec.md, "Pass 4"): the Earth seen
// from orbit, the sun, and the second stage with the Dragon capsule. It only
// shows during the orbit and sideways shots.

const NO_RAYCAST = () => null;
const SUN_DIRECTION = new THREE.Vector3(...SPACE_SUN_DIRECTION);
const ROCKET_DIRECTION = new THREE.Vector3(...SPACE_SET.rocketDirection);
const ROCKET_AXIS = new THREE.Vector3(0, 1, 0);
const SUN_DISTANCE = 50;
const SUN_SIZE = Object.freeze({ rays: [26, 26], halo: [46, 46], streak: [110, 2.2] });

// Upper stage, measured from the base of the second stage.
const STAGE = Object.freeze({
  ...UPPER_STAGE,
  middle: (UPPER_STAGE.top - NOZZLE_HEIGHT) / 2,
});

const EARTH_VERTEX = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    vLocal = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - world.xyz);
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const EARTH_FRAGMENT = /* glsl */ `
  uniform vec3 uSunDirection;
  uniform float uTime;
  uniform vec3 uDeepOcean;
  uniform vec3 uShallowOcean;
  uniform vec3 uForest;
  uniform vec3 uDesert;
  uniform vec3 uCloud;
  uniform vec3 uAtmosphere;
  uniform vec3 uShelf;
  uniform vec3 uMountain;
  uniform vec3 uTundra;
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vView;

  float earthHash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float earthNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(earthHash(i), earthHash(i + vec3(1.0, 0.0, 0.0)), f.x),
          mix(earthHash(i + vec3(0.0, 1.0, 0.0)), earthHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(earthHash(i + vec3(0.0, 0.0, 1.0)), earthHash(i + vec3(1.0, 0.0, 1.0)), f.x),
          mix(earthHash(i + vec3(0.0, 1.0, 1.0)), earthHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z
    );
  }

  float earthFbm(vec3 p) {
    float amplitude = 0.5;
    float sum = 0.0;
    for (int octave = 0; octave < 5; octave++) {
      sum += amplitude * earthNoise(p);
      p = p * 2.03 + vec3(1.7, 9.2, 3.1);
      amplitude *= 0.5;
    }
    return sum;
  }

  // Clouds as a function of a point on the unit sphere, so the surface can
  // also look up the cloud above a nearby point (for cloud shadows).
  float earthClouds(vec3 sphere) {
    float latitude = abs(sphere.y);
    vec3 p = sphere * vec3(5.0, 9.0, 5.0) + vec3(uTime * 0.008, 0.0, 0.0);
    p += vec3(earthNoise(p * 0.9), earthNoise(p * 0.9 + 5.2), earthNoise(p * 0.9 + 2.4)) * 1.1;
    float base = earthFbm(p);
    // More cloud at the equator and in the mid-latitude storm belts.
    float belts = 0.05 * cos(latitude * 18.0) + 0.03 * cos(latitude * 7.0);
    float cover = smoothstep(0.5, 0.57, base + belts);
    // Break the edges into streets and puffs.
    cover *= smoothstep(0.15, 0.55, earthNoise(sphere * 64.0) * 0.6 + base * 0.6);
    return cover;
  }

  void main() {
    vec3 sphere = normalize(vLocal);
    vec3 normal = normalize(vNormal);
    vec3 view = normalize(vView);
    float latitude = abs(sphere.y);

    // Continents: warped noise gives ragged coasts and gulfs.
    vec3 q = sphere * 3.2 + vec3(3.0, 1.0, 7.0);
    q += vec3(earthNoise(q * 2.2), earthNoise(q * 2.2 + 3.1), earthNoise(q * 2.2 + 7.7)) * 0.45;
    float continent = earthFbm(q);
    float detail = earthFbm(sphere * 16.0);
    float coast = continent + (detail - 0.5) * 0.09;
    float land = smoothstep(0.55, 0.556, coast);

    // Oceans: deep basins, lighter mid-ocean, turquoise shelves at the coasts.
    vec3 ocean = mix(uDeepOcean, uShallowOcean, smoothstep(0.3, 0.52, continent));
    ocean = mix(ocean, uShelf, smoothstep(0.52, 0.55, coast) * 0.85);

    // Land: forest where it is wet, desert in the dry subtropics, tundra
    // toward the poles, mountain ridges on the high ground.
    float moisture = earthFbm(sphere * 3.6 + vec3(11.0, 4.0, 2.0));
    float subtropic = 1.0 - smoothstep(0.08, 0.22, abs(latitude - 0.38));
    float dry = smoothstep(0.54, 0.66, moisture + subtropic * 0.14);
    vec3 ground = mix(uForest, uDesert, dry);
    ground = mix(ground, uTundra, smoothstep(0.58, 0.72, latitude));
    float ridge = 1.0 - abs(earthNoise(sphere * 40.0) * 2.0 - 1.0);
    ground = mix(ground, uMountain, smoothstep(0.63, 0.7, continent) * smoothstep(0.55, 0.9, ridge));
    ground *= 0.88 + 0.24 * earthNoise(sphere * 120.0);

    vec3 color = mix(ocean, ground, land);
    float ice = smoothstep(0.84, 0.87, latitude + (detail - 0.5) * 0.08);
    color = mix(color, uCloud * 0.95, ice);

    // Sunlight on the surface, with soft cloud shadows cast toward the night.
    float sun = dot(normal, uSunDirection);
    float clouds = earthClouds(sphere);
    float shadowCloud = earthClouds(normalize(sphere - uSunDirection * 0.006));
    float day = smoothstep(-0.08, 0.22, sun);
    float diffuse = 0.4 + 0.6 * clamp(sun, 0.0, 1.0);
    vec3 surface = color * diffuse * (1.0 - shadowCloud * 0.45);

    // Sun glint on open water, wider when the sun grazes the sea.
    vec3 mirrored = reflect(-uSunDirection, normal);
    float glint = pow(max(dot(mirrored, view), 0.0), 60.0);
    float fresnel = 0.3 + 0.7 * pow(1.0 - max(dot(normal, view), 0.0), 4.0);
    surface += vec3(1.0, 0.92, 0.78) * glint * fresnel * 0.9 * (1.0 - land) * (1.0 - ice);

    // Clouds sit above: bright on the day side, lit warm at the very edge.
    vec3 cloudColor = uCloud * (0.55 + 0.5 * clamp(sun, 0.0, 1.0));
    surface = mix(surface, cloudColor, clouds * 0.92);

    vec3 night = color * 0.035 + vec3(0.004, 0.009, 0.022);
    color = mix(night, surface, day);

    // Thin sunset line at the day/night edge.
    float dusk = exp(-pow(sun / 0.025, 2.0));
    color += vec3(1.0, 0.42, 0.14) * dusk * (0.025 + clouds * 0.1);

    // Air: blue haze thickens toward the edge of the disc, warmer near dusk.
    float rim = pow(1.0 - max(dot(normal, view), 0.0), 2.4);
    float rimLight = 0.12 + smoothstep(-0.3, 0.45, sun);
    color = mix(color, uAtmosphere * rimLight, clamp(rim * 0.55, 0.0, 0.6));
    color += uAtmosphere * pow(rim, 2.0) * rimLight * 0.6;
    color += vec3(1.0, 0.55, 0.3) * rim * dusk * 0.3;

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const HALO_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const HALO_FRAGMENT = /* glsl */ `
  uniform vec3 uSunDirection;
  uniform vec3 uAtmosphere;
  uniform float uNightGlow;
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    // Back faces of a shell slightly larger than the Earth. A line of sight
    // that grazes the Earth's edge meets the shell at facing ~0.29; the glow
    // peaks there and fades to nothing at the shell's own edge.
    vec3 normal = normalize(vNormal);
    float facing = max(dot(-normal, normalize(vView)), 0.0);
    float glow = pow(smoothstep(0.0, 0.3, facing), 2.5);
    float lit = uNightGlow + (1.0 - uNightGlow) * smoothstep(-0.4, 0.5, dot(normal, uSunDirection));
    gl_FragColor = vec4(uAtmosphere * glow * lit, 1.0);
    #include <colorspace_fragment>
  }
`;

// Shared value noise for the planets (same hash as the Earth's).
const PLANET_NOISE = /* glsl */ `
  float planetHash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float planetNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(planetHash(i), planetHash(i + vec3(1.0, 0.0, 0.0)), f.x),
          mix(planetHash(i + vec3(0.0, 1.0, 0.0)), planetHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(planetHash(i + vec3(0.0, 0.0, 1.0)), planetHash(i + vec3(1.0, 0.0, 1.0)), f.x),
          mix(planetHash(i + vec3(0.0, 1.0, 1.0)), planetHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z
    );
  }

  float planetFbm(vec3 p) {
    float amplitude = 0.5;
    float sum = 0.0;
    for (int octave = 0; octave < 5; octave++) {
      sum += amplitude * planetNoise(p);
      p = p * 2.03 + vec3(1.7, 9.2, 3.1);
      amplitude *= 0.5;
    }
    return sum;
  }
`;

const PLANET_VERTEX = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    vLocal = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Venus: no surface to see, only a thick pale-yellow cloud deck with faint
// sideways-V bands; its dense air softens the day/night edge.
const VENUS_FRAGMENT = /* glsl */ `
  uniform vec3 uSunDirection;
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uBright;
  uniform vec3 uHaze;
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vView;
  ${PLANET_NOISE}

  void main() {
    vec3 sphere = normalize(vLocal);
    vec3 normal = normalize(vNormal);
    vec3 view = normalize(vView);

    // Bands run along the latitude and bend into a sideways V at the equator.
    float latitude = sphere.y;
    vec3 p = sphere * vec3(2.2, 7.0, 2.2);
    p.x += abs(latitude) * 2.4 + uTime * 0.01;
    p += vec3(planetNoise(p * 1.3), planetNoise(p * 1.3 + 4.1), planetNoise(p * 1.3 + 8.3)) * 0.9;
    float cloud = planetFbm(p);
    float streak = planetFbm(sphere * vec3(3.0, 22.0, 3.0) + cloud * 1.6);
    vec3 color = mix(uDeep, uBright, smoothstep(0.25, 0.8, cloud * 0.8 + streak * 0.2));
    color *= 0.97 + 0.06 * planetNoise(sphere * 60.0);

    // Output is sRGB, so a linear falloff reads too bright: the night side
    // needs to drop close to black for the half-lit disc to read.
    float sun = dot(normal, uSunDirection);
    float day = smoothstep(-0.1, 0.45, sun);
    vec3 lit = color * (0.006 + 1.0 * day * day);

    // Haze: the limb glows and stays bright on the sunlit side.
    float rim = pow(1.0 - max(dot(normal, view), 0.0), 2.2);
    lit = mix(lit, uHaze * (0.01 + day), clamp(rim * 0.6, 0.0, 0.7));
    lit += uHaze * pow(rim, 3.0) * smoothstep(-0.3, 0.4, sun) * 0.5;

    gl_FragColor = vec4(lit, 1.0);
    #include <colorspace_fragment>
  }
`;

// Mercury: grey, airless, covered in craters; a sharp day/night edge where
// the crater walls catch the light.
const MERCURY_FRAGMENT = /* glsl */ `
  uniform vec3 uSunDirection;
  uniform vec3 uDark;
  uniform vec3 uLight;
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vView;
  ${PLANET_NOISE}

  vec3 cellPoint(vec3 cell) {
    return cell + vec3(planetHash(cell), planetHash(cell + 3.7), planetHash(cell + 7.1));
  }

  // Craters from a cell grid: x = relief, y = how much the crater walls
  // face the sun.
  vec2 craters(vec3 sphere, float scale, vec3 tangentSun) {
    vec3 p = sphere * scale;
    vec3 base = floor(p);
    float relief = 0.0;
    float slope = 0.0;
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        for (int z = -1; z <= 1; z++) {
          vec3 cell = base + vec3(float(x), float(y), float(z));
          vec3 offset = p - cellPoint(cell);
          float size = 0.22 + 0.3 * planetHash(cell + 11.0);
          float d = length(offset) / size;
          if (d < 1.25 && planetHash(cell + 5.0) > 0.35) {
            // Bowl inside, raised rim at the edge.
            float bowl = smoothstep(1.0, 0.0, d);
            float rim = exp(-pow((d - 1.0) / 0.16, 2.0));
            relief += rim * 0.6 - bowl * 0.5;
            // The far inner wall faces the sun; the near one is shaded.
            float wall = dot(normalize(offset + 1e-4), tangentSun);
            slope += bowl * (1.0 - bowl) * 4.0 * -wall + rim * wall * 0.8;
          }
        }
      }
    }
    return vec2(relief, slope);
  }

  void main() {
    vec3 sphere = normalize(vLocal);
    vec3 normal = normalize(vNormal);
    float sun = dot(normal, uSunDirection);
    vec3 tangentSun = normalize(uSunDirection - normal * sun + 1e-4);

    float albedo = planetFbm(sphere * 4.0);
    vec3 color = mix(uDark, uLight, smoothstep(0.3, 0.7, albedo));
    vec2 big = craters(sphere, 6.0, tangentSun);
    vec2 small = craters(sphere, 17.0, tangentSun);
    color *= 1.0 + big.x * 0.12 + small.x * 0.08;
    color *= 0.9 + 0.2 * planetNoise(sphere * 90.0);

    // Relief shows most near the day/night edge, like on the Moon.
    float grazing = 1.0 - smoothstep(0.0, 0.7, sun);
    float relief = (big.y * 0.35 + small.y * 0.2) * grazing * step(-0.05, sun);
    float light = clamp(clamp(sun, 0.0, 1.0) + relief, 0.0, 1.2);
    vec3 lit = color * (0.015 + 1.05 * light);

    gl_FragColor = vec4(lit, 1.0);
    #include <colorspace_fragment>
  }
`;

// Sun surface for the close stop: limb darkening and slow granulation. The
// corona sprite sits on top.
const SUN_SURFACE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SUN_SURFACE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uDetail;
  varying vec2 vUv;
  ${PLANET_NOISE}

  void main() {
    vec2 centred = vUv * 2.0 - 1.0;
    float r = length(centred);
    float mu = sqrt(max(0.0, 1.0 - r * r));
    // Limb darkening: the edge is cooler and dimmer than the centre. Far
    // away the sun is a white point; the detail comes in as it grows.
    vec3 core = vec3(1.0, 0.96, 0.86);
    vec3 limb = vec3(0.98, 0.46, 0.12);
    vec3 surface = mix(limb, core, pow(mu, 0.55)) * (0.5 + 0.55 * pow(mu, 0.5));
    // Granulation: small convection cells, stretched toward the edge.
    vec3 cellPoint = vec3(centred * 26.0 / (0.45 + 0.55 * mu), uTime * 0.12);
    float cells = planetNoise(cellPoint) * 0.65 + planetNoise(cellPoint * 2.1 + 3.0) * 0.35;
    surface *= 1.0 - 0.22 * smoothstep(0.35, 0.75, cells) * mu;
    // A few darker, larger patches (faculae and spots, kept subtle).
    surface *= 1.0 - 0.12 * smoothstep(0.62, 0.8, planetFbm(vec3(centred * 3.0, 7.0)));
    vec3 color = mix(vec3(1.0, 0.98, 0.94), surface, uDetail);
    gl_FragColor = vec4(color, 1.0);
  }
`;

// Sun: bright core, soft corona and thin rays, on one canvas texture.
function createSunTexture() {
  const size = 512;
  const canvas = globalThis.document?.createElement("canvas");
  if (!canvas) {
    return null;
  }
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const centre = size / 2;
  context.globalCompositeOperation = "lighter";

  const corona = context.createRadialGradient(centre, centre, 0, centre, centre, centre);
  corona.addColorStop(0, "rgba(255,250,235,1)");
  corona.addColorStop(0.05, "rgba(255,246,220,1)");
  corona.addColorStop(0.09, "rgba(255,232,190,0.55)");
  corona.addColorStop(0.25, "rgba(255,214,160,0.16)");
  corona.addColorStop(0.6, "rgba(255,200,140,0.04)");
  corona.addColorStop(1, "rgba(255,200,140,0)");
  context.fillStyle = corona;
  context.fillRect(0, 0, size, size);

  // Fine rays of uneven length, like a real lens starburst.
  const rays = 28;
  for (let index = 0; index < rays; index += 1) {
    const angle = (index / rays) * Math.PI * 2 + 0.2 + Math.sin(index * 7.3) * 0.04;
    const reach = 0.3 + 0.7 * Math.abs(Math.sin(index * 2.17 + 0.6));
    const length = centre * reach;
    const strength = 0.18 + 0.32 * reach;
    const ray = context.createLinearGradient(
      centre,
      centre,
      centre + Math.cos(angle) * length,
      centre + Math.sin(angle) * length,
    );
    ray.addColorStop(0, `rgba(255,242,215,${strength.toFixed(3)})`);
    ray.addColorStop(0.35, `rgba(255,236,205,${(strength * 0.45).toFixed(3)})`);
    ray.addColorStop(1, "rgba(255,236,205,0)");
    context.strokeStyle = ray;
    context.lineWidth = 1 + reach * 1.6;
    context.beginPath();
    context.moveTo(centre, centre);
    context.lineTo(centre + Math.cos(angle) * length, centre + Math.sin(angle) * length);
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Anamorphic flare: a thin horizontal streak through the sun, the signature of
// a widescreen lens.
function createStreakTexture() {
  const width = 512;
  const height = 32;
  const canvas = globalThis.document?.createElement("canvas");
  if (!canvas) {
    return null;
  }
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const image = context.createImageData(width, height);
  for (let y = 0; y < height; y += 1) {
    const v = (y - height / 2 + 0.5) / (height / 2);
    const across = Math.exp(-v * v * 9);
    for (let x = 0; x < width; x += 1) {
      const u = (x - width / 2 + 0.5) / (width / 2);
      const along = (1 - Math.abs(u)) ** 2.2;
      const alpha = across * along;
      const index = (y * width + x) * 4;
      image.data[index] = 190;
      image.data[index + 1] = 215;
      image.data[index + 2] = 255;
      image.data[index + 3] = Math.round(alpha * 255);
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Bright back-lit edge on the sun side of the rocket: the painted material
// only has wrapped light, which leaves a back-lit rocket flat.
function addSunRim(material, strength) {
  material.uniforms.uRimStrength = { value: strength };
  material.uniforms.uRimColor = { value: new THREE.Color("#fff1dc") };
  material.fragmentShader = material.fragmentShader
    .replace(
      "uniform vec3 uMoonDirection;",
      "uniform vec3 uMoonDirection;\n  uniform float uRimStrength;\n  uniform vec3 uRimColor;",
    )
    .replace(
      "gl_FragColor = vec4(color, 1.0);",
      `vec3 rimView = normalize(cameraPosition - vWorldPosition);
    float rimEdge = pow(1.0 - clamp(abs(dot(normal, rimView)), 0.0, 1.0), 3.0);
    float rimSun = smoothstep(-0.15, 0.6, dot(normal, uMoonDirection));
    float rimBehind = 0.45 + 0.55 * clamp(dot(-rimView, uMoonDirection), 0.0, 1.0);
    color += uRimColor * rimEdge * rimSun * rimBehind * uRimStrength;
    gl_FragColor = vec4(color, 1.0);`,
    );
  return material;
}

function useSpaceAssets() {
  const assets = useMemo(() => {
    const shared = getNightPondSharedUniforms();
    const sunlit = (options) => {
      const material = createPaintedMaterial(shared, { fireflyResponse: 0, ...options });
      material.uniforms.uMoonDirection = { value: SUN_DIRECTION.clone() };
      return addSunRim(material, options.rim ?? 0.9);
    };
    const atmosphere = new THREE.Color("#5fa8ff");
    const glowTexture = createGlowTexture();
    const sunTexture = createSunTexture();
    const streakTexture = createStreakTexture();

    return {
      earthGeometry: new THREE.SphereGeometry(SPACE_SET.earthRadius, 128, 96),
      earthMaterial: new THREE.ShaderMaterial({
        vertexShader: EARTH_VERTEX,
        fragmentShader: EARTH_FRAGMENT,
        uniforms: {
          uSunDirection: { value: SUN_DIRECTION.clone() },
          uTime: { value: 0 },
          uDeepOcean: { value: new THREE.Color("#071e44") },
          uShallowOcean: { value: new THREE.Color("#12427a") },
          uShelf: { value: new THREE.Color("#2a8a9c") },
          uForest: { value: new THREE.Color("#2f5a33") },
          uDesert: { value: new THREE.Color("#b89a66") },
          uMountain: { value: new THREE.Color("#6b5f52") },
          uTundra: { value: new THREE.Color("#7c8270") },
          uCloud: { value: new THREE.Color("#eef3fa") },
          uAtmosphere: { value: atmosphere },
        },
      }),
      haloMaterial: new THREE.ShaderMaterial({
        vertexShader: HALO_VERTEX,
        fragmentShader: HALO_FRAGMENT,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uSunDirection: { value: SUN_DIRECTION.clone() },
          uAtmosphere: { value: atmosphere },
          uNightGlow: { value: 0.2 },
        },
      }),
      ...createUpperStageGeometries(),
      ...createUpperStageEngineGeometries(),
      ...createVacuumPlumeMaterials(),
      // Same paint as the pad rocket; the shadow side is lifted a little as
      // earthshine, so the backlit body still reads white like at launch.
      body: sunlit({ ...ROCKET_PAINT.body, shadow: "#8e9ab4" }),
      band: sunlit({ ...ROCKET_PAINT.band, rim: 0.5 }),
      seam: sunlit({ ...ROCKET_PAINT.seam }),
      solar: sunlit({ ...ROCKET_PAINT.solar, rim: 0.6 }),
      heatShield: sunlit({ ...ROCKET_PAINT.heatShield, rim: 0.5 }),
      nozzleMaterial: sunlit({
        shadow: "#0d0f14",
        lit: "#3b3f48",
        highlight: "#8a8f99",
        noiseScale: 2.4,
        doubleSided: true,
        rim: 0.6,
      }),
      window: new THREE.MeshBasicMaterial({ color: "#ffd89a", toneMapped: false }),
      glowTexture,
      nozzleGlow: createGlowMaterial(glowTexture, "#ffc27a"),
      sunTexture,
      sunMaterial: new THREE.SpriteMaterial({
        map: sunTexture,
        color: "#ffffff",
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        fog: false,
      }),
      sunHalo: createGlowMaterial(glowTexture, "#fff1dc"),
      streakTexture,
      streakMaterial: new THREE.SpriteMaterial({
        map: streakTexture,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        fog: false,
      }),
      sunDiscGeometry: new THREE.CircleGeometry(1.1, 64),
      sunDiscMaterial: new THREE.ShaderMaterial({
        vertexShader: SUN_SURFACE_VERTEX,
        fragmentShader: SUN_SURFACE_FRAGMENT,
        uniforms: { uTime: { value: 0 }, uDetail: { value: 0 } },
        fog: false,
        toneMapped: false,
        // Off-centre, the camera-facing glow sprites tilt against the disc
        // and would cut it along a straight line.
        depthWrite: false,
      }),
      planetGeometry: new THREE.SphereGeometry(1, 96, 64),
      venusMaterial: new THREE.ShaderMaterial({
        vertexShader: PLANET_VERTEX,
        fragmentShader: VENUS_FRAGMENT,
        uniforms: {
          uSunDirection: { value: SUN_DIRECTION.clone() },
          uTime: { value: 0 },
          // Real Venus in visible light: pale yellow-white, faint bands.
          uDeep: { value: new THREE.Color("#cfb184") },
          uBright: { value: new THREE.Color("#f7efdc") },
          uHaze: { value: new THREE.Color("#f6d9a4") },
        },
      }),
      venusHalo: new THREE.ShaderMaterial({
        vertexShader: HALO_VERTEX,
        fragmentShader: HALO_FRAGMENT,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uSunDirection: { value: SUN_DIRECTION.clone() },
          uAtmosphere: { value: new THREE.Color("#e6c891") },
          // No glow on the night side: it outlined the dark limb.
          uNightGlow: { value: 0 },
        },
      }),
      mercuryMaterial: new THREE.ShaderMaterial({
        vertexShader: PLANET_VERTEX,
        fragmentShader: MERCURY_FRAGMENT,
        uniforms: {
          uSunDirection: { value: SUN_DIRECTION.clone() },
          uDark: { value: new THREE.Color("#5a5652") },
          uLight: { value: new THREE.Color("#9c958c") },
        },
      }),
    };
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

// The shared upper stage and engine (RocketUpperStage.jsx), centred on its
// middle so it flies and rolls about its own centre.
function UpperStage({ assets, rollRef, plumeRef, glowRef }) {
  return (
    <group position={[0, -STAGE.middle, 0]}>
      <group ref={rollRef}>
        <UpperStageEngine geometry={assets} materials={assets} />
        <UpperStageBody geometry={assets} materials={assets} />
      </group>
      <VacuumPlume
        geometry={assets}
        materials={assets}
        plumeRef={plumeRef}
        glowRef={glowRef}
        glowMaterial={assets.nozzleGlow}
      />
    </group>
  );
}

const HALO_FAR = new THREE.Color("#fff1dc");
const HALO_NEAR = new THREE.Color("#ffb978");
const BODY_LIT = new THREE.Color(ROCKET_PAINT.body.lit);
const BODY_HOVER = new THREE.Color("#f2f6ff");
const PLANET_LOOK = Object.freeze({
  venus: Object.freeze({ material: "venusMaterial", halo: "venusHalo", tilt: 0.05 }),
  mercury: Object.freeze({ material: "mercuryMaterial", halo: null, tilt: 0.2 }),
});
const headingScratch = new THREE.Vector3();
const planetScratch = new THREE.Vector3();

function Planet({ planet, assets, planetRef }) {
  const look = PLANET_LOOK[planet.id];
  return (
    <group
      ref={planetRef}
      position={planet.centre}
      rotation={[look.tilt, 0.6, 0]}
      scale={planet.radius}
      visible={false}
    >
      <mesh geometry={assets.planetGeometry} material={assets[look.material]} raycast={NO_RAYCAST} />
      {look.halo ? (
        <mesh
          geometry={assets.planetGeometry}
          material={assets[look.halo]}
          scale={1.035}
          raycast={NO_RAYCAST}
        />
      ) : null}
    </group>
  );
}

export default function SpaceScene({
  motionRef,
  onActivate = () => {},
  onSunActivate = () => {},
  onHoverChange = () => {},
}) {
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const assets = useSpaceAssets();
  const groupRef = useRef(null);
  const earthRef = useRef(null);
  const rocketRef = useRef(null);
  const plumeRef = useRef(null);
  const glowRef = useRef(null);
  const sunRef = useRef(null);
  const sunHaloRef = useRef(null);
  const sunDiscRef = useRef(null);
  const streakRef = useRef(null);
  const rollRef = useRef(null);
  const timeRef = useRef(0);
  const hoverRef = useRef(0);
  const planetRefs = useRef([]);

  // Compile the space shaders while the pond loads. Otherwise the first cut
  // to orbit freezes the page for about two seconds (measured in Chromium on
  // Windows / ANGLE) while the Earth shader compiles. compile() also covers
  // the hidden group.
  useEffect(() => {
    const group = groupRef.current;
    if (group && typeof gl.compileAsync === "function") {
      gl.compileAsync(group, camera, scene).catch(() => {});
    }
  }, [gl, camera, scene]);

  const earthPosition = useMemo(
    () => SPACE_SET.origin.map((value, axis) => value + SPACE_SET.earthCentre[axis]),
    [],
  );
  const rocketQuaternion = useMemo(
    () => new THREE.Quaternion().setFromUnitVectors(ROCKET_AXIS, ROCKET_DIRECTION),
    [],
  );
  const isClickable = () => motionRef.current.phase === ROCKET_PHASE.CRUISE;
  const isSunClickable = () => canDiveIntoSun(motionRef.current.phase, motionRef.current.stop);
  // The hidden sun disc rests at the origin, over the pond's rocket
  // reflection, so it only takes pointer hits at the sun stop.
  const sunRaycast = useCallback(
    function sunRaycast(raycaster, intersects) {
      if (canDiveIntoSun(motionRef.current.phase, motionRef.current.stop)) {
        THREE.Mesh.prototype.raycast.call(this, raycaster, intersects);
      }
    },
    [motionRef],
  );

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    timeRef.current += delta;
    const time = timeRef.current;
    const motion = motionRef.current;
    const shot = getCameraShot(motion.launchClock, motion.voyage);
    const group = groupRef.current;
    if (!group) {
      return;
    }
    group.visible = isSpaceShot(shot);
    if (!group.visible) {
      return;
    }

    // The sketch of the sideways shot has no Earth in it.
    if (earthRef.current) {
      earthRef.current.visible = shot === CAMERA_SHOT.ORBIT;
    }
    assets.earthMaterial.uniforms.uTime.value = time;

    // In the flyby the rocket turns toward the sun and flies at it.
    const rocket = rocketRef.current;
    if (rocket) {
      if (motion.voyage > 0) {
        rocket.position.set(...getVoyageRocketPosition(motion.voyage, motion.dive));
        headingScratch.set(...getVoyageRocketHeading(motion.voyage, motion.dive));
        rocket.quaternion.setFromUnitVectors(ROCKET_AXIS, headingScratch);
      } else {
        rocket.position.set(...getSpaceRocketPosition(motion.launchClock));
        rocket.quaternion.copy(rocketQuaternion);
      }
    }

    // Hovering the rocket in the hold brightens it (a click starts the flyby).
    hoverRef.current = THREE.MathUtils.damp(hoverRef.current, motion.rocketHover, 10, delta);
    assets.body.uniforms.uLitColor.value.lerpColors(BODY_LIT, BODY_HOVER, hoverRef.current * 0.7);

    // Planets show only when near enough to stay inside the star sphere.
    VOYAGE_PLANETS.forEach((planet, index) => {
      const object = planetRefs.current[index];
      if (object) {
        planetScratch.set(...planet.centre);
        object.visible =
          shot === CAMERA_SHOT.VOYAGE &&
          planetScratch.distanceTo(camera.position) - planet.radius < VOYAGE_SET.visibleDistance;
      }
    });
    assets.venusMaterial.uniforms.uTime.value = time;
    // Upper stages roll slowly; it keeps the hold alive.
    if (rollRef.current) {
      rollRef.current.rotation.y = time * 0.14;
    }

    // Vacuum plume: wide, faint, always flickering.
    const flicker = 1 + Math.sin(time * 37) * 0.05 + Math.sin(time * 59) * 0.04;
    if (plumeRef.current) {
      plumeRef.current.scale.set(flicker, 1 + (flicker - 1) * 2, flicker);
    }
    if (glowRef.current) {
      const size = 0.7 * flicker;
      glowRef.current.scale.set(size, size, 1);
    }
    for (const material of [assets.plumeOuter, assets.plumeInner]) {
      material.uniforms.uTime.value = time;
    }
    assets.plumeOuter.uniforms.uIntensity.value = 0.32;
    assets.plumeInner.uniforms.uIntensity.value = 1.1;
    assets.nozzleGlow.opacity = 0.9;

    // The sun sits around the camera like the stars, so it reads as
    // infinitely far. Arriving at it in the flyby grows it.
    const sunScale = getVoyageSunScale(motion.voyage, motion.dive);
    const near = Math.min(1, (sunScale - 1) / (VOYAGE_SET.sunGrowth - 1));
    // The disc grows fully; the glow and rays grow less, or they wash out the
    // whole frame.
    const rays = 1 + (sunScale - 1) * 0.35;
    const halo = 1 + (sunScale - 1) * 0.3;
    const sprites = [
      [sunRef.current, SUN_SIZE.rays[0] * rays, SUN_SIZE.rays[1] * rays],
      [sunHaloRef.current, SUN_SIZE.halo[0] * halo, SUN_SIZE.halo[1] * halo],
      [streakRef.current, SUN_SIZE.streak[0] * rays, SUN_SIZE.streak[1] * (1 + near)],
    ];
    for (const [sprite, width, height] of sprites) {
      if (sprite) {
        sprite.position.copy(camera.position).addScaledVector(SUN_DIRECTION, SUN_DISTANCE);
        sprite.scale.set(width, height, 1);
      }
    }
    const disc = sunDiscRef.current;
    if (disc) {
      disc.position.copy(camera.position).addScaledVector(SUN_DIRECTION, SUN_DISTANCE + 0.5);
      disc.lookAt(camera.position);
      disc.scale.setScalar(sunScale);
    }
    assets.sunDiscMaterial.uniforms.uTime.value = time;
    assets.sunDiscMaterial.uniforms.uDetail.value = near;
    // Close up, the starburst would cover the frame; it fades back.
    assets.sunMaterial.opacity = 1 - near * 0.88;
    assets.streakMaterial.opacity = 0.4 - near * 0.15;
    // Close up, the glow warms into a corona around the disc.
    assets.sunHalo.opacity = 0.4 - near * 0.1;
    assets.sunHalo.color.lerpColors(HALO_FAR, HALO_NEAR, near);
  });

  return (
    <group ref={groupRef} name="space-set" visible={false}>
      <group ref={earthRef} position={earthPosition}>
        <mesh geometry={assets.earthGeometry} material={assets.earthMaterial} raycast={NO_RAYCAST} />
        <mesh
          geometry={assets.earthGeometry}
          material={assets.haloMaterial}
          scale={1.045}
          raycast={NO_RAYCAST}
        />
      </group>
      <group
        ref={rocketRef}
        quaternion={rocketQuaternion}
        onPointerOver={(event) => {
          event.stopPropagation();
          if (isClickable()) {
            onHoverChange("rocket");
          }
        }}
        onPointerOut={() => onHoverChange(null)}
        onClick={(event) => {
          event.stopPropagation();
          if (isClickable()) {
            onActivate();
          }
        }}
      >
        <UpperStage assets={assets} rollRef={rollRef} plumeRef={plumeRef} glowRef={glowRef} />
      </group>
      {VOYAGE_PLANETS.map((planet, index) => (
        <Planet
          key={planet.id}
          planet={planet}
          assets={assets}
          planetRef={(object) => {
            planetRefs.current[index] = object;
          }}
        />
      ))}
      {/* At the sun stop a click on the sun flies into it (pass 10). */}
      <mesh
        ref={sunDiscRef}
        geometry={assets.sunDiscGeometry}
        material={assets.sunDiscMaterial}
        raycast={sunRaycast}
        onPointerOver={(event) => {
          event.stopPropagation();
          if (isSunClickable()) {
            onHoverChange("sun");
          }
        }}
        onPointerOut={() => onHoverChange(null)}
        onClick={(event) => {
          event.stopPropagation();
          if (isSunClickable()) {
            onSunActivate();
          }
        }}
      />
      <sprite
        ref={sunHaloRef}
        material={assets.sunHalo}
        scale={[SUN_SIZE.halo[0], SUN_SIZE.halo[1], 1]}
        raycast={NO_RAYCAST}
        renderOrder={1}
      />
      <sprite
        ref={streakRef}
        material={assets.streakMaterial}
        scale={[SUN_SIZE.streak[0], SUN_SIZE.streak[1], 1]}
        raycast={NO_RAYCAST}
        renderOrder={2}
      />
      <sprite
        ref={sunRef}
        material={assets.sunMaterial}
        scale={[SUN_SIZE.rays[0], SUN_SIZE.rays[1], 1]}
        raycast={NO_RAYCAST}
        renderOrder={2}
      />
    </group>
  );
}

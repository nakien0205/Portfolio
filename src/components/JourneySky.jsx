import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { NIGHT_POND } from "../nightPondFireflies.js";
import {
  CAMERA_SHOT,
  ROCKET_SITE,
  getCameraShot,
  getRocketAltitude,
  getRocketCentreY,
  getSpaceAmount,
  isSpaceShot,
} from "../rocketJourney.js";

// Sky for the rocket journey: stars and the moon (seen once the camera looks
// up at the launch site), the night-to-space colour change, and the speed
// streaks that run past the rocket while it climbs through the air.

const NO_RAYCAST = () => null;
const STAR_COUNT = 900;
const STAR_RADIUS = 60;
const SPEED_LINE_COUNT = 72;
const SPEED_LINE_DEPTH = 14;
const STREAK_COUNT = 64;
const STREAK_RANGE = 15;
const NIGHT_COLOR = new THREE.Color("#0a1628");
const SPACE_COLOR = new THREE.Color("#02030a");
// The painted shaders end up showing fog one colour-space step brighter than
// the background. The pond view was tuned with that look, so it stays there;
// away from the pond the fog is corrected so the horizon meets the sky.
const NIGHT_FOG_MATCHED = NIGHT_COLOR.clone().convertSRGBToLinear();
const SPACE_FOG_MATCHED = SPACE_COLOR.clone().convertSRGBToLinear();
const fogScratch = new THREE.Color();
const MOON_DIRECTION = new THREE.Vector3(...NIGHT_POND.moonDirection).normalize();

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

function createLineAssets(count) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(count * 2 * 3), 3),
  );
  const colors = new Float32Array(count * 2 * 4);
  for (let index = 0; index < count; index += 1) {
    // Tail fades to nothing, head is bright.
    colors.set([0.8, 0.88, 1, 0, 0.92, 0.96, 1, 1], index * 8);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 4));
  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  return { geometry, material };
}

function useDisposable(assets) {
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
}

function Stars({ starsRef, material }) {
  const geometry = useMemo(() => {
    const random = createRandom(11);
    const positions = new Float32Array(STAR_COUNT * 3);
    const direction = new THREE.Vector3();
    for (let index = 0; index < STAR_COUNT; index += 1) {
      direction
        .set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1)
        .normalize()
        .multiplyScalar(STAR_RADIUS);
      positions.set([direction.x, direction.y, direction.z], index * 3);
    }
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return result;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <points
      ref={starsRef}
      geometry={geometry}
      material={material}
      frustumCulled={false}
      raycast={NO_RAYCAST}
      renderOrder={-1}
    />
  );
}

// PARKED for later (user, 2026-11-24): radial lines that fly out of the
// picture, a zoom toward the viewer. That is wrong for a rocket climbing
// straight up, so this is not mounted; it is kept for a later shot that
// flies toward the camera.
export function RadialSpeedLines({ motionRef }) {
  const camera = useThree((state) => state.camera);
  const linesRef = useRef(null);
  const timeRef = useRef(0);

  const assets = useMemo(() => {
    const random = createRandom(5);
    const lines = Array.from({ length: SPEED_LINE_COUNT }, () => ({
      angle: random() * Math.PI * 2,
      phase: random(),
      speed: 0.7 + random() * 0.8,
      length: 0.6 + random() * 1.4,
    }));
    return { lines, ...createLineAssets(SPEED_LINE_COUNT) };
  }, []);
  useDisposable(assets);

  useFrame((_, rawDelta) => {
    timeRef.current += Math.min(rawDelta, 0.05);
    const lines = linesRef.current;
    const strength = motionRef.current.speedLines;
    assets.material.opacity = strength * 0.75;
    if (!lines) {
      return;
    }
    lines.visible = strength > 0.01;
    lines.position.copy(camera.position);
    lines.quaternion.copy(camera.quaternion);
    if (!lines.visible) {
      return;
    }
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * SPEED_LINE_DEPTH;
    const reach = halfHeight * Math.max(camera.aspect, 1) * 1.25;
    const inner = halfHeight * 0.25;
    const position = assets.geometry.attributes.position;
    assets.lines.forEach((line, index) => {
      const travel = (timeRef.current * line.speed * 0.9 + line.phase) % 1;
      const radius = inner + travel * travel * (reach - inner);
      const length = line.length * (0.3 + travel * 1.6);
      const cos = Math.cos(line.angle);
      const sin = Math.sin(line.angle);
      const centreY = halfHeight * 0.12;
      position.setXYZ(index * 2, cos * radius, centreY + sin * radius, -SPEED_LINE_DEPTH);
      position.setXYZ(
        index * 2 + 1,
        cos * (radius + length),
        centreY + sin * (radius + length),
        -SPEED_LINE_DEPTH,
      );
    });
    position.needsUpdate = true;
  });

  return (
    <lineSegments
      ref={linesRef}
      geometry={assets.geometry}
      material={assets.material}
      frustumCulled={false}
      raycast={NO_RAYCAST}
      visible={false}
    />
  );
}

// Streaks parallel to the rocket that stream down past it, so the climb reads
// as speed upward. They thin out as the air does.
function SpeedStreaks({ motionRef }) {
  const linesRef = useRef(null);
  const timeRef = useRef(0);

  const assets = useMemo(() => {
    const random = createRandom(23);
    const streaks = [];
    while (streaks.length < STREAK_COUNT) {
      const x = (random() * 2 - 1) * 9;
      const z = -8 + random() * 13;
      // Keep the column between the camera and the rocket clear.
      if (Math.abs(x) < 1.1 && z > -1.2) {
        continue;
      }
      streaks.push({
        x,
        z,
        phase: random(),
        speed: 9 + random() * 7,
        length: 1.2 + random() * 2.6,
      });
    }
    return { streaks, ...createLineAssets(STREAK_COUNT) };
  }, []);
  useDisposable(assets);

  useFrame((_, rawDelta) => {
    timeRef.current += Math.min(rawDelta, 0.05);
    const motion = motionRef.current;
    const lines = linesRef.current;
    const altitude = getRocketAltitude(motion.lift);
    const thinning = 1 - THREE.MathUtils.smoothstep(getSpaceAmount(altitude), 0.6, 0.95);
    const strength = motion.speedLines * thinning;
    assets.material.opacity = strength * 0.6;
    if (!lines) {
      return;
    }
    lines.visible =
      strength > 0.01 && getCameraShot(motion.launchClock) === CAMERA_SHOT.ALONGSIDE;
    if (!lines.visible) {
      return;
    }
    lines.position.set(ROCKET_SITE.x, getRocketCentreY(altitude), ROCKET_SITE.z);
    const position = assets.geometry.attributes.position;
    const half = STREAK_RANGE / 2;
    assets.streaks.forEach((streak, index) => {
      const travel =
        (timeRef.current * streak.speed + streak.phase * STREAK_RANGE) % STREAK_RANGE;
      const head = half - travel;
      // Faded tail above, bright head below: the streak falls past the rocket.
      position.setXYZ(index * 2, streak.x, head + streak.length, streak.z);
      position.setXYZ(index * 2 + 1, streak.x, head, streak.z);
    });
    position.needsUpdate = true;
  });

  return (
    <lineSegments
      ref={linesRef}
      geometry={assets.geometry}
      material={assets.material}
      frustumCulled={false}
      raycast={NO_RAYCAST}
      visible={false}
    />
  );
}

export default function JourneySky({ motionRef }) {
  const camera = useThree((state) => state.camera);
  const scene = useThree((state) => state.scene);
  const starsRef = useRef(null);
  const moonRef = useRef(null);

  const assets = useMemo(
    () => ({
      starMaterial: new THREE.PointsMaterial({
        color: "#dfe8ff",
        size: 1.6,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        fog: false,
      }),
      moonGeometry: new THREE.CircleGeometry(1.6, 48),
      moonMaterial: new THREE.MeshBasicMaterial({
        color: "#e9efd8",
        transparent: true,
        fog: false,
        depthWrite: false,
        toneMapped: false,
      }),
    }),
    [],
  );
  useDisposable(assets);

  useFrame(() => {
    const motion = motionRef.current;
    const space = getSpaceAmount(getRocketAltitude(motion.lift));

    if (scene.background?.isColor) {
      scene.background.lerpColors(NIGHT_COLOR, SPACE_COLOR, space);
    }
    if (scene.fog?.isFog) {
      fogScratch.lerpColors(NIGHT_FOG_MATCHED, SPACE_FOG_MATCHED, space);
      scene.fog.color
        .lerpColors(NIGHT_COLOR, SPACE_COLOR, space)
        .lerp(fogScratch, Math.min(1, motion.toRocket * 4));
    }

    // Stars and moon sit around the camera so they read as infinitely far.
    const stars = starsRef.current;
    if (stars) {
      stars.position.copy(camera.position);
    }
    assets.starMaterial.opacity = 0.45 + space * 0.55;

    const moon = moonRef.current;
    if (moon) {
      moon.position.copy(camera.position).addScaledVector(MOON_DIRECTION, STAR_RADIUS * 0.8);
      moon.lookAt(camera.position);
      // The space shots are lit by the sun; the moon stays out of them.
      moon.visible = !isSpaceShot(getCameraShot(motion.launchClock));
    }
    assets.moonMaterial.opacity = 1 - space * 0.6;
  });

  return (
    <>
      <Stars starsRef={starsRef} material={assets.starMaterial} />
      <mesh
        ref={moonRef}
        geometry={assets.moonGeometry}
        material={assets.moonMaterial}
        raycast={NO_RAYCAST}
        renderOrder={-1}
      />
      <SpeedStreaks motionRef={motionRef} />
    </>
  );
}

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  ROCKET_PHASE,
  ROCKET_SHAPE,
  ROCKET_SITE,
  getBoosterSeparation,
  getRocketAltitude,
  getStageSeparation,
} from "../rocketJourney.js";
import {
  createFlameMaterial,
  createGlowMaterial,
  createGlowTexture,
  createLatticeTowerMatrices,
  createSmokeSystem,
} from "../rocketEffects.js";
import { createPaintedMaterial, getNightPondSharedUniforms } from "./NightPond.jsx";
import {
  ROCKET_PAINT,
  UpperStageBody,
  UpperStageEngine,
  VacuumPlume,
  createUpperStageEngineGeometries,
  createUpperStageGeometries,
  createVacuumPlumeMaterials,
} from "./RocketUpperStage.jsx";

// Launch site at the far back of the pond: a Falcon Heavy with a Dragon
// capsule on its mount, an open steel access tower with a crew arm, a
// lightning tower, floodlights, trees and grass.
// Spec: _bmad-output/implementation-artifacts/rocket-launch/00-spec.md

const NO_RAYCAST = () => null;
// Pad floodlights light the rocket from the front left; the moon sits behind.
const FLOOD_DIRECTION = new THREE.Vector3(-0.45, 0.55, 0.7).normalize();
const SMOKE_COUNT = 56;
const BODY_LIT = new THREE.Color(ROCKET_PAINT.body.lit);
const BODY_HOVER = new THREE.Color("#f2f6ff");
const smoothstep = THREE.MathUtils.smoothstep;
// The spent first stage tumbles about its middle.
const FIRST_STAGE_PIVOT = ROCKET_SHAPE.firstStageHeight / 2;
const UPPER_STAGE_BASE = ROCKET_SHAPE.firstStageHeight + ROCKET_SHAPE.interstageHeight;

const CAPSULE_START =
  ROCKET_SHAPE.firstStageHeight +
  ROCKET_SHAPE.interstageHeight +
  ROCKET_SHAPE.secondStageHeight +
  ROCKET_SHAPE.trunkHeight;

const ACCESS_TOWER = { x: -1.25, z: -0.05, width: 0.5, height: 5.2, levels: 13 };
const LIGHTNING_TOWER = { x: 1.4, z: -0.1, width: 0.24, height: 5.8, levels: 16 };
const WARNING_LIGHTS = [
  { x: ACCESS_TOWER.x, y: ACCESS_TOWER.height + 0.06, z: ACCESS_TOWER.z, phase: 0 },
  { x: LIGHTNING_TOWER.x, y: LIGHTNING_TOWER.height + 0.7, z: LIGHTNING_TOWER.z, phase: 0.5 },
  { x: LIGHTNING_TOWER.x, y: LIGHTNING_TOWER.height * 0.52, z: LIGHTNING_TOWER.z, phase: 0.5 },
];
const FLOODLIGHTS = [
  { x: -1.05, z: 1.7 },
  { x: 1.15, z: 1.8 },
];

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

function floodlit(material) {
  material.uniforms.uMoonDirection = { value: FLOOD_DIRECTION.clone() };
  return material;
}

function useSiteAssets() {
  const assets = useMemo(() => {
    const shared = getNightPondSharedUniforms();
    const painted = (options) =>
      createPaintedMaterial(shared, { fireflyResponse: 0, ...options });
    const random = createRandom(42);

    const smokeSeeds = Array.from({ length: SMOKE_COUNT }, (_, index) => ({
      side: index % 2 === 0 ? -1 : 1,
      angle: (random() - 0.5) * 1.6,
      reach: 0.25 + random() * 1.0,
      lift: random(),
      size: 0.6 + random() * 0.7,
      drift: random() * Math.PI * 2,
      delay: random() * 1.1,
    }));

    const grass = [];
    const object = new THREE.Object3D();
    for (let index = 0; index < 220; index += 1) {
      const x = (random() - 0.5) * 9;
      const z = 1.2 + random() * 2.8;
      // Keep the path in front of the pad open.
      if (Math.abs(x) < 0.9 && z < 2.6) {
        continue;
      }
      object.position.set(x, 0, z);
      object.rotation.set((random() - 0.5) * 0.4, random() * Math.PI, (random() - 0.5) * 0.4);
      object.scale.set(1, 0.18 + random() * 0.28, 1);
      object.updateMatrix();
      grass.push(object.matrix.clone());
    }

    const trees = [
      { x: -2.5, z: 0.4, size: 0.62, height: 0.9 },
      { x: -3.2, z: -0.5, size: 0.78, height: 1.1 },
      { x: -3.9, z: 0.6, size: 0.55, height: 0.8 },
      { x: -2.9, z: 1.4, size: 0.45, height: 0.6 },
      { x: 2.6, z: 0.5, size: 0.66, height: 0.95 },
      { x: 3.4, z: -0.4, size: 0.82, height: 1.15 },
      { x: 4.1, z: 0.7, size: 0.5, height: 0.75 },
      { x: 3.0, z: 1.5, size: 0.42, height: 0.55 },
    ];

    const lattice = [
      ...createLatticeTowerMatrices(ACCESS_TOWER),
      ...createLatticeTowerMatrices({ ...LIGHTNING_TOWER, post: 0.026, beam: 0.012 }),
    ];

    const glowTexture = createGlowTexture();
    const smoke = createSmokeSystem(SMOKE_COUNT);

    return {
      ...createUpperStageGeometries(),
      ...createUpperStageEngineGeometries(),
      ...createVacuumPlumeMaterials(),
      box: new THREE.BoxGeometry(1, 1, 1),
      lamp: new THREE.SphereGeometry(1, 10, 8),
      blade: new THREE.ConeGeometry(0.035, 1, 4).translate(0, 0.5, 0),
      flame: new THREE.ConeGeometry(1, 1, 24, 1, true).rotateX(Math.PI).translate(0, -0.5, 0),
      body: floodlit(painted(ROCKET_PAINT.body)),
      band: floodlit(painted(ROCKET_PAINT.band)),
      seam: floodlit(painted(ROCKET_PAINT.seam)),
      solar: floodlit(painted(ROCKET_PAINT.solar)),
      heatShield: floodlit(painted(ROCKET_PAINT.heatShield)),
      nozzleMaterial: floodlit(
        painted({ shadow: "#0d0f14", lit: "#3b3f48", highlight: "#8a8f99", noiseScale: 2.4, doubleSided: true }),
      ),
      steel: floodlit(painted({ shadow: "#151a24", lit: "#3d4558", highlight: "#7a849a", noiseScale: 2.5 })),
      concrete: floodlit(painted({ shadow: "#1d222c", lit: "#4a505c", highlight: "#7b8290", noiseScale: 2 })),
      bark: painted({ shadow: "#0e0b0a", lit: "#2c2119", highlight: "#4d3a2b", noiseScale: 4 }),
      leaves: painted({ shadow: "#0a1a1a", lit: "#1f4434", highlight: "#4d7d54", noiseScale: 1.6 }),
      grassMaterial: painted({
        shadow: "#08181b",
        lit: "#1d4236",
        highlight: "#4f7f55",
        noiseScale: 1.8,
        tipLight: 1,
        swayAmount: 0.05,
        swayReference: 0.35,
        doubleSided: true,
      }),
      window: new THREE.MeshBasicMaterial({ color: "#ffd89a", toneMapped: false }),
      warningLamp: new THREE.MeshBasicMaterial({ color: "#ff3b2e", toneMapped: false }),
      floodLamp: new THREE.MeshBasicMaterial({ color: "#fff1d0", toneMapped: false }),
      flameOuter: createFlameMaterial({ seed: 3.1 }),
      flameInner: createFlameMaterial({ hot: true, seed: 7.7 }),
      glowTexture,
      nozzleGlow: createGlowMaterial(glowTexture, "#ffb25c"),
      vacuumGlow: createGlowMaterial(glowTexture, "#ffc27a"),
      separationPuff: createGlowMaterial(glowTexture, "#e6ecf8"),
      padGlow: createGlowMaterial(glowTexture, "#ff9a4a"),
      warningGlows: WARNING_LIGHTS.map(() => createGlowMaterial(glowTexture, "#ff3b2e")),
      floodGlow: createGlowMaterial(glowTexture, "#ffe3b0"),
      smokeGeometry: smoke.geometry,
      smokeMaterial: smoke.material,
      smokeSeeds,
      grass,
      trees,
      lattice,
    };
  }, []);

  useEffect(
    () => () => {
      Object.values(assets)
        .flat()
        .forEach((asset) => {
          if (asset && typeof asset.dispose === "function") {
            asset.dispose();
          }
        });
    },
    [assets],
  );

  return assets;
}

// One cylinder section of the rocket, with its base at y0.
function Section({ assets, material, y0, height, radius = ROCKET_SHAPE.radius }) {
  return (
    <mesh
      geometry={assets.cylinder}
      material={material}
      position={[0, y0 + height / 2, 0]}
      scale={[radius, height, radius]}
    />
  );
}

function FoldedLegs({ assets }) {
  const r = ROCKET_SHAPE.radius;
  return [0, 1, 2, 3].map((index) => {
    const angle = Math.PI / 4 + (index * Math.PI) / 2;
    return (
      <mesh
        key={index}
        geometry={assets.box}
        material={assets.band}
        position={[Math.sin(angle) * (r + 0.012), 0.42, Math.cos(angle) * (r + 0.012)]}
        rotation={[0, angle, 0]}
        scale={[0.05, 0.7, 0.02]}
      />
    );
  });
}

// Stowed grid fins near the top of a first stage.
function GridFins({ assets, y }) {
  const r = ROCKET_SHAPE.radius;
  return [0, 1, 2, 3].map((index) => {
    const angle = Math.PI / 4 + (index * Math.PI) / 2;
    return (
      <mesh
        key={index}
        geometry={assets.box}
        material={assets.band}
        position={[Math.sin(angle) * (r + 0.03), y, Math.cos(angle) * (r + 0.03)]}
        rotation={[0, angle, 0]}
        scale={[0.075, 0.07, 0.06]}
      />
    );
  });
}

function Flame({ assets, flameRef, glowRef, radius = 0.16 }) {
  return (
    <>
      <group ref={flameRef} visible={false}>
        <mesh geometry={assets.flame} material={assets.flameOuter} scale={[radius, 1, radius]} raycast={NO_RAYCAST} />
        <mesh
          geometry={assets.flame}
          material={assets.flameInner}
          scale={[radius * 0.55, 0.55, radius * 0.55]}
          raycast={NO_RAYCAST}
        />
      </group>
      <sprite ref={glowRef} material={assets.nozzleGlow} position={[0, -0.06, 0]} scale={0} raycast={NO_RAYCAST} />
    </>
  );
}

function Booster({ assets, boosterRef, flameRef, glowRef }) {
  const { firstStageHeight, boosterNoseHeight, radius } = ROCKET_SHAPE;
  return (
    <group ref={boosterRef}>
      <Section assets={assets} material={assets.band} y0={0} height={0.12} radius={radius * 1.03} />
      <Section assets={assets} material={assets.body} y0={0.12} height={firstStageHeight - 0.3} />
      <Section assets={assets} material={assets.band} y0={firstStageHeight - 0.18} height={0.18} />
      <mesh
        geometry={assets.cone}
        material={assets.body}
        position={[0, firstStageHeight + boosterNoseHeight / 2, 0]}
        scale={[radius, boosterNoseHeight, radius]}
      />
      <GridFins assets={assets} y={firstStageHeight - 0.26} />
      <FoldedLegs assets={assets} />
      <Flame assets={assets} flameRef={flameRef} glowRef={glowRef} />
    </group>
  );
}

function Rocket({
  assets,
  rocketRef,
  firstStageRef,
  upperStageRef,
  leftRef,
  rightRef,
  flameRefs,
  glowRefs,
  vacuumRefs,
  puffRef,
  onPointerOver,
  onPointerOut,
  onClick,
}) {
  const { radius, firstStageHeight, interstageHeight } = ROCKET_SHAPE;
  const secondStageStart = firstStageHeight + interstageHeight;

  return (
    <group
      ref={rocketRef}
      name="rocket"
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
      onClick={onClick}
    >
      {/* First stage with the interstage; it drops away at stage separation. */}
      <group ref={firstStageRef} position={[0, FIRST_STAGE_PIVOT, 0]}>
        <group position={[0, -FIRST_STAGE_PIVOT, 0]}>
          <Section assets={assets} material={assets.band} y0={0} height={0.12} radius={radius * 1.03} />
          <Section assets={assets} material={assets.body} y0={0.12} height={firstStageHeight - 0.12} />
          <Section assets={assets} material={assets.band} y0={firstStageHeight} height={interstageHeight} />
          <GridFins assets={assets} y={firstStageHeight + 0.1} />
          <FoldedLegs assets={assets} />
          <Flame assets={assets} flameRef={flameRefs.core} glowRef={glowRefs.core} radius={0.17} />
        </group>
      </group>
      {/* Second stage and Dragon: the same model and engine the space shots
          use. The engine hides inside the interstage until separation. */}
      <group ref={upperStageRef} position={[0, secondStageStart, 0]}>
        <UpperStageEngine geometry={assets} materials={assets} />
        <UpperStageBody geometry={assets} materials={assets} />
        <VacuumPlume
          geometry={assets}
          materials={assets}
          plumeRef={vacuumRefs.plume}
          glowRef={vacuumRefs.glow}
          glowMaterial={assets.vacuumGlow}
        />
        <sprite ref={puffRef} material={assets.separationPuff} scale={0} visible={false} raycast={NO_RAYCAST} />
      </group>
      <Booster assets={assets} boosterRef={leftRef} flameRef={flameRefs.left} glowRef={glowRefs.left} />
      <Booster assets={assets} boosterRef={rightRef} flameRef={flameRefs.right} glowRef={glowRefs.right} />
    </group>
  );
}

function InstancedStatic({ geometry, material, matrices }) {
  const meshRef = useRef(null);
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) {
      return;
    }
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
  }, [matrices]);
  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, matrices.length]}
      raycast={NO_RAYCAST}
      frustumCulled={false}
    />
  );
}

export default function RocketLaunchSite({ motionRef, onActivate, onHoverChange }) {
  const assets = useSiteAssets();
  const rocketRef = useRef(null);
  const firstStageRef = useRef(null);
  const upperStageRef = useRef(null);
  const vacuumRefs = { plume: useRef(null), glow: useRef(null) };
  const puffRef = useRef(null);
  const leftRef = useRef(null);
  const rightRef = useRef(null);
  const armRef = useRef(null);
  const padGlowRef = useRef(null);
  const warningRefs = useRef([]);
  const flameRefs = { core: useRef(null), left: useRef(null), right: useRef(null) };
  const glowRefs = { core: useRef(null), left: useRef(null), right: useRef(null) };
  const hoverRef = useRef(0);
  const timeRef = useRef(0);
  const smokeAgeRef = useRef(0);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    timeRef.current += delta;
    const time = timeRef.current;
    const motion = motionRef.current;
    const altitude = getRocketAltitude(motion.lift);
    const ignition = motion.ignition;

    const stage = getStageSeparation(motion.launchClock);

    // Rocket position, with launch shake; it calms when the core cuts off.
    const rocket = rocketRef.current;
    if (rocket) {
      const shake =
        0.014 * ignition * (1 - smoothstep(altitude, 3, 18)) +
        0.003 * smoothstep(altitude, 20, 60) * Math.max(stage.coreThrust, stage.secondStageThrust * 0.5);
      rocket.position.set(
        Math.sin(time * 53) * shake,
        ROCKET_SITE.mountHeight + altitude,
        Math.cos(time * 47) * shake,
      );
      rocket.rotation.z = Math.sin(time * 0.7) * 0.012 * smoothstep(altitude, 30, 70);
    }

    // After its engine lights, the upper stage climbs out of the frame.
    const upperStage = upperStageRef.current;
    if (upperStage) {
      upperStage.position.y = UPPER_STAGE_BASE + stage.climb;
    }

    // Stage separation: the spent first stage falls back and tumbles.
    const firstStage = firstStageRef.current;
    if (firstStage) {
      firstStage.position.set(stage.drift, FIRST_STAGE_PIVOT + stage.drop, 0);
      firstStage.rotation.z = stage.tilt;
      // Hidden once it is far below the alongside frame.
      firstStage.visible = stage.drop > -12;
    }
    const puff = puffRef.current;
    if (puff) {
      const size = 0.9 * (1 - stage.puff) + 0.3;
      puff.visible = stage.puff > 0.01;
      puff.scale.set(size * 1.6, size, 1);
      assets.separationPuff.opacity = 0.55 * stage.puff;
    }

    // Side boosters.
    const separation = getBoosterSeparation(motion.separation);
    if (leftRef.current && rightRef.current) {
      leftRef.current.position.set(-separation.x, separation.y, 0);
      leftRef.current.rotation.z = separation.tilt;
      rightRef.current.position.set(separation.x, separation.y, 0);
      rightRef.current.rotation.z = -separation.tilt;
      const boostersGone = motion.separation >= 1;
      leftRef.current.visible = !boostersGone;
      rightRef.current.visible = !boostersGone;
    }

    // Engine flames grow with the climb; boosters cut off at separation.
    const flicker = 1 + Math.sin(time * 41) * 0.06 + Math.sin(time * 67) * 0.05;
    const climb = Math.min(altitude / 10, 1);
    const coreLength = ignition * (0.6 + climb * 2.1) * flicker;
    const boosterThrust = 1 - smoothstep(motion.separation, 0, 0.12);
    const engines = [
      ["core", stage.coreThrust],
      ["left", boosterThrust],
      ["right", boosterThrust],
    ];
    for (const [key, thrust] of engines) {
      const flame = flameRefs[key].current;
      const length = coreLength * thrust;
      if (flame) {
        flame.visible = length > 0.01;
        flame.scale.set(1 + (flicker - 1) * 0.5, Math.max(length, 0.001), 1 + (flicker - 1) * 0.5);
      }
      const glow = glowRefs[key].current;
      if (glow) {
        const size = 0.75 * ignition * thrust * flicker;
        glow.scale.set(size, size, 1);
        glow.visible = size > 0.01;
      }
    }
    for (const material of [assets.flameOuter, assets.flameInner]) {
      material.uniforms.uTime.value = time;
      material.uniforms.uIntensity.value = Math.min(1.3, ignition * 1.8);
    }
    assets.nozzleGlow.opacity = Math.min(1, ignition * 1.5) * 0.85;

    // Second-stage engine: lights after separation, the plume grows out.
    const vacuum = stage.secondStageThrust;
    const plume = vacuumRefs.plume.current;
    if (plume) {
      plume.visible = vacuum > 0.01;
      const width = (0.35 + 0.65 * vacuum) * flicker;
      plume.scale.set(width, Math.max(vacuum, 0.001) * (1 + (flicker - 1) * 2), width);
    }
    const vacuumGlow = vacuumRefs.glow.current;
    if (vacuumGlow) {
      // A brighter flash as the engine lights, settling to a steady glow.
      const flash = Math.sin(Math.PI * Math.min(vacuum * 1.3, 1)) * 0.5;
      const size = (0.7 * vacuum + flash) * flicker;
      vacuumGlow.visible = size > 0.01;
      vacuumGlow.scale.set(size, size, 1);
    }
    for (const material of [assets.plumeOuter, assets.plumeInner]) {
      material.uniforms.uTime.value = time;
    }
    assets.plumeOuter.uniforms.uIntensity.value = 0.32 * vacuum;
    assets.plumeInner.uniforms.uIntensity.value = 1.1 * vacuum;
    assets.vacuumGlow.opacity = 0.9 * vacuum;

    // The engines light the pad while the rocket is low.
    const padLight = ignition * (1 - smoothstep(altitude, 1.5, 14));
    assets.padGlow.opacity = padLight * 0.9 * flicker;
    if (padGlowRef.current) {
      padGlowRef.current.visible = padLight > 0.005;
    }

    // The crew access arm swings back during ignition.
    if (armRef.current) {
      armRef.current.rotation.y = 1.25 * smoothstep(ignition, 0, 0.6);
    }

    // Smoke rolls out sideways from the flame trench, billows up, then thins
    // after the rocket has gone.
    smokeAgeRef.current = ignition > 0 ? smokeAgeRef.current + delta : 0;
    const age = smokeAgeRef.current;
    const fade = 1 - smoothstep(altitude, 14, 45);
    assets.smokeMaterial.uniforms.uOpacity.value = 0.9 * fade * Math.min(1, ignition * 3);
    assets.smokeMaterial.uniforms.uWarm.value = padLight;
    const offsets = assets.smokeGeometry.attributes.aOffset;
    const sizes = assets.smokeGeometry.attributes.aSize;
    const alphas = assets.smokeGeometry.attributes.aAlpha;
    const growth = 1.3 + Math.min(altitude / 6, 1) * 1.8;
    assets.smokeSeeds.forEach((seed, index) => {
      const local = Math.max(age - seed.delay, 0);
      const roll = 1 - Math.exp(-local * 0.8);
      const reach = seed.reach * roll * growth;
      const billow = 1 - Math.exp(-local * 0.35);
      offsets.setXYZ(
        index,
        seed.side * (0.45 + reach * 1.5) * Math.cos(seed.angle) + Math.sin(time * 0.5 + seed.drift) * 0.05,
        0.18 + seed.lift * (0.25 + billow * 1.1) + reach * 0.12,
        Math.sin(seed.angle) * reach * 0.6,
      );
      sizes.setX(index, (0.35 + reach * 0.6 + billow * 0.4) * seed.size);
      alphas.setX(index, smoothstep(local, 0, 0.35));
    });
    offsets.needsUpdate = true;
    sizes.needsUpdate = true;
    alphas.needsUpdate = true;

    // Red warning lights blink slowly; floodlights hold steady.
    const blink = (phase) =>
      smoothstep(Math.sin((time / 1.8 + phase) * Math.PI * 2), 0.1, 0.6);
    warningRefs.current.forEach((sprite, index) => {
      if (sprite) {
        const on = blink(WARNING_LIGHTS[index].phase);
        sprite.scale.set(0.12 + on * 0.18, 0.12 + on * 0.18, 1);
        sprite.material.opacity = 0.2 + on * 0.8;
      }
    });
    assets.floodGlow.opacity = 0.75;

    // Hover brightens the rocket body.
    hoverRef.current = THREE.MathUtils.damp(hoverRef.current, motion.rocketHover, 10, delta);
    assets.body.uniforms.uLitColor.value.lerpColors(BODY_LIT, BODY_HOVER, hoverRef.current * 0.7);

    if (motion.phase !== ROCKET_PHASE.POND) {
      state.invalidate();
    }
  });

  const isClickable = () => motionRef.current.phase === ROCKET_PHASE.ROCKET_READY;
  const armHeight = ROCKET_SITE.mountHeight + CAPSULE_START + 0.12;

  return (
    <group name="rocket-launch-site" position={[ROCKET_SITE.x, ROCKET_SITE.groundY, ROCKET_SITE.z]}>
      {/* Launch mount */}
      <mesh
        geometry={assets.box}
        material={assets.concrete}
        position={[0, ROCKET_SITE.mountHeight / 2, 0]}
        scale={[1.6, ROCKET_SITE.mountHeight, 0.9]}
        raycast={NO_RAYCAST}
      />

      {/* Lattice towers */}
      <InstancedStatic geometry={assets.box} material={assets.steel} matrices={assets.lattice} />
      <group ref={armRef} position={[ACCESS_TOWER.x + ACCESS_TOWER.width / 2, armHeight, 0]}>
        <mesh
          geometry={assets.box}
          material={assets.steel}
          position={[0.43, 0, 0]}
          scale={[0.86, 0.1, 0.14]}
          raycast={NO_RAYCAST}
        />
      </group>
      <mesh
        geometry={assets.cone}
        material={assets.steel}
        position={[LIGHTNING_TOWER.x, LIGHTNING_TOWER.height + 0.32, LIGHTNING_TOWER.z]}
        scale={[0.03, 0.64, 0.03]}
        raycast={NO_RAYCAST}
      />
      {WARNING_LIGHTS.map((light, index) => (
        <group key={index} position={[light.x, light.y, light.z]}>
          <mesh geometry={assets.lamp} material={assets.warningLamp} scale={0.025} raycast={NO_RAYCAST} />
          <sprite
            ref={(sprite) => {
              warningRefs.current[index] = sprite;
            }}
            material={assets.warningGlows[index]}
            raycast={NO_RAYCAST}
          />
        </group>
      ))}

      {/* Floodlights aimed at the rocket */}
      {FLOODLIGHTS.map((light, index) => (
        <group key={index} position={[light.x, 0, light.z]}>
          <mesh
            geometry={assets.box}
            material={assets.steel}
            position={[0, 0.1, 0]}
            scale={[0.14, 0.2, 0.08]}
            raycast={NO_RAYCAST}
          />
          <mesh geometry={assets.lamp} material={assets.floodLamp} position={[0, 0.17, -0.045]} scale={0.035} raycast={NO_RAYCAST} />
          <sprite material={assets.floodGlow} position={[0, 0.17, -0.06]} scale={[0.5, 0.5, 1]} raycast={NO_RAYCAST} />
        </group>
      ))}

      {/* Trees */}
      {assets.trees.map((tree, index) => (
        <group key={index} position={[tree.x, 0, tree.z]}>
          <mesh
            geometry={assets.cylinder}
            material={assets.bark}
            position={[0, tree.height / 2, 0]}
            scale={[0.06, tree.height, 0.06]}
            raycast={NO_RAYCAST}
          />
          <mesh
            geometry={assets.crown}
            material={assets.leaves}
            position={[0, tree.height + tree.size * 0.55, 0]}
            scale={[tree.size, tree.size * 0.85, tree.size]}
            raycast={NO_RAYCAST}
          />
        </group>
      ))}

      <InstancedStatic geometry={assets.blade} material={assets.grassMaterial} matrices={assets.grass} />

      <Rocket
        assets={assets}
        rocketRef={rocketRef}
        firstStageRef={firstStageRef}
        upperStageRef={upperStageRef}
        vacuumRefs={vacuumRefs}
        puffRef={puffRef}
        leftRef={leftRef}
        rightRef={rightRef}
        flameRefs={flameRefs}
        glowRefs={glowRefs}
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
      />

      <sprite
        ref={padGlowRef}
        material={assets.padGlow}
        position={[0, ROCKET_SITE.mountHeight + 0.15, 0.5]}
        scale={[4.2, 1.8, 1]}
        visible={false}
        raycast={NO_RAYCAST}
      />

      <mesh
        geometry={assets.smokeGeometry}
        material={assets.smokeMaterial}
        frustumCulled={false}
        raycast={NO_RAYCAST}
        renderOrder={3}
      />
    </group>
  );
}

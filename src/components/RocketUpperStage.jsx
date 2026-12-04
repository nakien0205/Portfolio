import * as THREE from "three";
import { ROCKET_SHAPE } from "../rocketJourney.js";
import { createFlameMaterial } from "../rocketEffects.js";

// One second stage + Dragon model, shared by the launch site and the space
// set, so the rocket keeps the same shape and paint across the cut to space.

// Paint for the painted material (shadow / lit / highlight), shared by both.
export const ROCKET_PAINT = Object.freeze({
  body: Object.freeze({ shadow: "#6f7d99", lit: "#cfd8e8", highlight: "#f6f8ff", noiseScale: 0.9 }),
  band: Object.freeze({ shadow: "#07090d", lit: "#161b24", highlight: "#3a4250", noiseScale: 1.2 }),
  seam: Object.freeze({ shadow: "#4f5a72", lit: "#9aa5bb", highlight: "#cbd3e2", noiseScale: 0.9 }),
  solar: Object.freeze({ shadow: "#0c1222", lit: "#1f2c4c", highlight: "#6680bb", noiseScale: 3 }),
  heatShield: Object.freeze({ shadow: "#0b0c10", lit: "#24262c", highlight: "#55585f", noiseScale: 2 }),
});

// Heights measured from the base of the second stage.
export const UPPER_STAGE = (() => {
  const { secondStageHeight, trunkHeight, capsuleHeight, noseHeight } = ROCKET_SHAPE;
  const trunkStart = secondStageHeight;
  const capsuleStart = trunkStart + trunkHeight;
  const capsuleEnd = capsuleStart + capsuleHeight;
  return Object.freeze({ trunkStart, capsuleStart, capsuleEnd, top: capsuleEnd + noseHeight });
})();

export function createUpperStageGeometries() {
  const r = ROCKET_SHAPE.radius;
  return {
    cylinder: new THREE.CylinderGeometry(1, 1, 1, 32),
    capsule: new THREE.CylinderGeometry(ROCKET_SHAPE.capsuleTopRadius / r, 1, 1, 32),
    cone: new THREE.ConeGeometry(1, 1, 32),
    crown: new THREE.IcosahedronGeometry(1, 1),
    // Half shells for the Dragon trunk: solar cells on one side, white
    // radiators on the other.
    halfShell: new THREE.CylinderGeometry(1, 1, 1, 24, 1, true, 0, Math.PI),
  };
}

// Second-stage engine (vacuum nozzle) below the base of the second stage.
// On the pad it is hidden inside the interstage; it shows once the first
// stage has dropped away.
export const NOZZLE_HEIGHT = 0.4;
const NO_RAYCAST = () => null;

export function createUpperStageEngineGeometries() {
  return {
    nozzle: new THREE.CylinderGeometry(0.075, 0.16, NOZZLE_HEIGHT, 32, 1, true),
    nozzleLip: new THREE.TorusGeometry(0.158, 0.01, 8, 48).rotateX(Math.PI / 2),
    // Vacuum plume: flares wide from the nozzle. uv.y is 0 at the nozzle.
    plume: new THREE.CylinderGeometry(0.75, 0.15, 2.1, 32, 1, true)
      .rotateX(Math.PI)
      .translate(0, -1.05, 0),
    plumeCore: new THREE.ConeGeometry(1, 1, 24, 1, true).rotateX(Math.PI).translate(0, -0.5, 0),
  };
}

// Vacuum plume: wide, soft and pale, fading to a cool blue-grey.
export function createVacuumPlumeMaterials() {
  return {
    plumeOuter: createFlameMaterial({
      hot: true,
      seed: 5.3,
      edge: 1,
      colors: { hot: "#fff8ec", mid: "#ffe2b8", cool: "#7f9ccc" },
    }),
    plumeInner: createFlameMaterial({ hot: true, seed: 2.9 }),
    // A radiatively cooled nozzle glows hot at its lip.
    nozzleHot: new THREE.MeshBasicMaterial({ color: "#ff7a3a", toneMapped: false, fog: false }),
  };
}

// Nozzle, hot lip and collar. `materials` holds nozzleMaterial, nozzleHot
// and band. Base of the second stage at y = 0.
export function UpperStageEngine({ geometry, materials }) {
  const { radius } = ROCKET_SHAPE;
  return (
    <>
      <mesh
        geometry={geometry.nozzle}
        material={materials.nozzleMaterial}
        position={[0, -NOZZLE_HEIGHT / 2, 0]}
      />
      <mesh
        geometry={geometry.nozzleLip}
        material={materials.nozzleHot}
        position={[0, -NOZZLE_HEIGHT + 0.004, 0]}
        raycast={NO_RAYCAST}
      />
      {/* Collar where the interstage was. */}
      <mesh
        geometry={geometry.cylinder}
        material={materials.band}
        position={[0, 0.035, 0]}
        scale={[radius * 1.02, 0.07, radius * 1.02]}
      />
    </>
  );
}

// The vacuum plume and nozzle glow, hanging from the nozzle exit. Scale the
// plume group and the glow sprite from the frame loop.
export function VacuumPlume({ geometry, materials, plumeRef, glowRef, glowMaterial }) {
  return (
    <>
      <group ref={plumeRef} position={[0, -NOZZLE_HEIGHT, 0]}>
        <mesh geometry={geometry.plume} material={materials.plumeOuter} raycast={NO_RAYCAST} />
        <mesh
          geometry={geometry.plumeCore}
          material={materials.plumeInner}
          scale={[0.13, 0.7, 0.13]}
          raycast={NO_RAYCAST}
        />
      </group>
      <sprite
        ref={glowRef}
        material={glowMaterial}
        position={[0, -NOZZLE_HEIGHT - 0.04, 0]}
        scale={[0.7, 0.7, 1]}
        raycast={NO_RAYCAST}
      />
    </>
  );
}

// `geometry` from createUpperStageGeometries; `materials` holds body, band,
// seam, solar, heatShield and window. Base of the second stage at y = 0.
export function UpperStageBody({ geometry, materials }) {
  const { radius, secondStageHeight, trunkHeight, capsuleHeight, capsuleTopRadius, noseHeight } =
    ROCKET_SHAPE;
  const { trunkStart, capsuleStart, capsuleEnd } = UPPER_STAGE;
  const windowRadius = radius - (0.16 / capsuleHeight) * (radius - capsuleTopRadius);
  const trunkBody = trunkHeight - 0.035;
  const section = (material, y0, height, sectionRadius = radius) => (
    <mesh
      geometry={geometry.cylinder}
      material={material}
      position={[0, y0 + height / 2, 0]}
      scale={[sectionRadius, height, sectionRadius]}
    />
  );

  return (
    <>
      {section(materials.body, 0, secondStageHeight)}
      {section(materials.seam, 0.32, 0.012, radius * 1.006)}
      {section(materials.seam, 0.6, 0.012, radius * 1.006)}
      {section(materials.band, trunkStart, 0.035, radius * 1.01)}
      <mesh
        geometry={geometry.halfShell}
        material={materials.solar}
        position={[0, trunkStart + 0.035 + trunkBody / 2, 0]}
        scale={[radius * 0.98, trunkBody, radius * 0.98]}
      />
      <mesh
        geometry={geometry.halfShell}
        material={materials.body}
        position={[0, trunkStart + 0.035 + trunkBody / 2, 0]}
        rotation={[0, Math.PI, 0]}
        scale={[radius * 0.98, trunkBody, radius * 0.98]}
      />
      {section(materials.heatShield, capsuleStart - 0.02, 0.03, radius * 1.005)}
      <mesh
        geometry={geometry.capsule}
        material={materials.body}
        position={[0, capsuleStart + capsuleHeight / 2, 0]}
        scale={[radius, capsuleHeight, radius]}
      />
      <mesh
        geometry={geometry.cone}
        material={materials.body}
        position={[0, capsuleEnd + noseHeight / 2, 0]}
        scale={[capsuleTopRadius, noseHeight, capsuleTopRadius]}
      />
      <mesh
        geometry={geometry.crown}
        material={materials.window}
        position={[0, capsuleStart + 0.16, windowRadius - 0.004]}
        scale={[0.035, 0.03, 0.012]}
      />
    </>
  );
}

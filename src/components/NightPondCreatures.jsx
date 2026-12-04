import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { NIGHT_POND } from "../nightPondFireflies.js";
import {
  FROG,
  createFishSchool,
  createFrogTimer,
  stepFishSchool,
  stepFrogTimer,
  triggerFrogCroak,
} from "../nightPondCreatures.js";

// Frog and fish for the Night Pond, built from simple shapes in code.

const NO_RAYCAST = () => null;
const RIPPLE_POOL = 6;
const RIPPLE_SECONDS = 2.2;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

// --- Frog ----------------------------------------------------------------

function Part({ geometry, material, position, scale, rotation }) {
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={position}
      scale={scale}
      rotation={rotation}
      raycast={NO_RAYCAST}
    />
  );
}

function FrogEye({ side, geometry, skin, iris, pupil, eyesRef }) {
  const groupRef = useRef(null);
  const ballRef = useRef(null);
  const pupilRef = useRef(null);

  useEffect(() => {
    eyesRef.current[side > 0 ? 0 : 1] = {
      group: groupRef.current,
      ball: ballRef.current,
      pupil: pupilRef.current,
    };
  }, [eyesRef, side]);

  return (
    <group ref={groupRef} position={[side * 0.085, 0.235, 0.13]}>
      {/* Skin bulge the eye sits in. */}
      <Part geometry={geometry} material={skin} scale={[0.06, 0.05, 0.06]} position={[0, -0.012, 0]} />
      <group ref={ballRef} position={[side * 0.008, 0.006, 0.012]}>
        <Part geometry={geometry} material={iris} scale={[0.048, 0.048, 0.048]} />
        <mesh ref={pupilRef} geometry={geometry} material={pupil} scale={[0.026, 0.014, 0.01]} raycast={NO_RAYCAST} />
      </group>
    </group>
  );
}

export function Frog({ makePainted, hiveRef, leadRef, runtimeRef, sceneRetired }) {
  const parts = useMemo(() => {
    const geometry = new THREE.SphereGeometry(1, 32, 20);
    return {
      geometry,
      skin: makePainted({ shadow: "#0b1f15", lit: "#2f5a2e", highlight: "#7aa356", noiseScale: 6 }),
      belly: makePainted({ shadow: "#3a3a28", lit: "#aeb07e", highlight: "#e3dfb0", noiseScale: 12 }),
      iris: makePainted({ shadow: "#4a3810", lit: "#c99d3c", highlight: "#f4da80", noiseScale: 20 }),
      pupil: new THREE.MeshBasicMaterial({ color: "#040605" }),
    };
  }, [makePainted]);

  useEffect(
    () => () => Object.values(parts).forEach((part) => part.dispose?.()),
    [parts],
  );

  const rootRef = useRef(null);
  const bodyRef = useRef(null);
  const headRef = useRef(null);
  const throatRef = useRef(null);
  const eyesRef = useRef([null, null]);
  const timerRef = useRef(null);
  const croakSequenceRef = useRef(0);
  if (timerRef.current === null) {
    timerRef.current = createFrogTimer();
  }
  const scratch = useMemo(
    () => ({ target: new THREE.Vector3(), local: new THREE.Vector3(), quaternion: new THREE.Quaternion() }),
    [],
  );

  useFrame((_, rawDelta) => {
    if (sceneRetired || !rootRef.current) {
      return;
    }
    const delta = Math.min(rawDelta, 0.05);
    const runtime = runtimeRef?.current;
    // The journey's end asks for one croak right now (pass 10).
    const croakSequence = runtime?.frogCroakSequence ?? 0;
    if (croakSequence !== croakSequenceRef.current) {
      croakSequenceRef.current = croakSequence;
      triggerFrogCroak(timerRef.current);
    }
    const timer = stepFrogTimer(timerRef.current, delta);
    const hive = hiveRef.current;
    const lead = leadRef.current;
    // While the camera comes out of its eye, the frog faces forward with
    // centred pupils and does not blink.
    const facing = (runtime?.frogFacing ?? 0) > 0;

    // Look at the hive if there is one, else the lead firefly, else a wanderer.
    if (hive.recruitedCount > 0) {
      scratch.target.set(hive.centroid.x, hive.centroid.y, hive.centroid.z);
    } else if (lead.strength > 0.2) {
      scratch.target.copy(lead.position);
    } else {
      const index = Math.floor(timer.time / 4) % hive.flies.length;
      const fly = hive.flies[index];
      scratch.target.set(fly.x, fly.y, fly.z);
    }

    // Breathing.
    bodyRef.current.scale.y = facing ? 1 : 1 + Math.sin(timer.time * 2.3) * 0.018;

    // Head turns a little toward the target.
    scratch.local.copy(scratch.target);
    rootRef.current.worldToLocal(scratch.local);
    const yaw = facing ? 0 : THREE.MathUtils.clamp(Math.atan2(scratch.local.x, scratch.local.z), -0.4, 0.4);
    headRef.current.rotation.y = facing ? 0 : THREE.MathUtils.damp(headRef.current.rotation.y, yaw, 3, delta);

    // Throat puff when croaking.
    const puff = timer.puff;
    throatRef.current.scale.set(0.1 + puff * 0.05, 0.06 + puff * 0.05, 0.075 + puff * 0.04);

    // Eyes: pupils follow the target, blink closes the eyeball vertically.
    for (const eye of eyesRef.current) {
      if (!eye?.group) {
        continue;
      }
      if (facing) {
        scratch.local.copy(Z_AXIS);
      } else {
        scratch.local.copy(scratch.target);
        eye.ball.worldToLocal(scratch.local);
        scratch.local.normalize();
        scratch.local.z = Math.max(scratch.local.z, 0.3);
        scratch.local.normalize();
      }
      eye.pupil.position.copy(scratch.local).multiplyScalar(0.044);
      scratch.quaternion.setFromUnitVectors(Z_AXIS, scratch.local);
      eye.pupil.quaternion.copy(scratch.quaternion);
      eye.ball.scale.y = facing ? 1 : 1 - timer.blink * 0.92;
    }
  });

  const { geometry, skin, belly, iris, pupil } = parts;

  return (
    <group
      ref={rootRef}
      name="night-pond-frog"
      position={[FROG.x, NIGHT_POND.waterY + 0.008, FROG.z]}
      rotation={[0, FROG.rotationY, 0]}
      scale={FROG.scale}
    >
      <group ref={bodyRef}>
        {/* Body and haunches */}
        <Part geometry={geometry} material={skin} position={[0, 0.1, -0.03]} scale={[0.16, 0.11, 0.19]} rotation={[-0.3, 0, 0]} />
        <Part geometry={geometry} material={skin} position={[0.14, 0.065, -0.09]} scale={[0.075, 0.065, 0.12]} rotation={[0, 0.3, 0]} />
        <Part geometry={geometry} material={skin} position={[-0.14, 0.065, -0.09]} scale={[0.075, 0.065, 0.12]} rotation={[0, -0.3, 0]} />
        {/* Back feet */}
        <Part geometry={geometry} material={skin} position={[0.2, 0.012, 0.03]} scale={[0.065, 0.014, 0.1]} rotation={[0, 0.5, 0]} />
        <Part geometry={geometry} material={skin} position={[-0.2, 0.012, 0.03]} scale={[0.065, 0.014, 0.1]} rotation={[0, -0.5, 0]} />
        {/* Front legs and feet */}
        <Part geometry={geometry} material={skin} position={[0.095, 0.055, 0.17]} scale={[0.028, 0.065, 0.03]} rotation={[0.35, 0, -0.2]} />
        <Part geometry={geometry} material={skin} position={[-0.095, 0.055, 0.17]} scale={[0.028, 0.065, 0.03]} rotation={[0.35, 0, 0.2]} />
        <Part geometry={geometry} material={skin} position={[0.11, 0.01, 0.22]} scale={[0.045, 0.012, 0.05]} />
        <Part geometry={geometry} material={skin} position={[-0.11, 0.01, 0.22]} scale={[0.045, 0.012, 0.05]} />
        {/* Head, throat and eyes turn together */}
        <group ref={headRef} position={[0, 0, 0.02]}>
          <Part geometry={geometry} material={skin} position={[0, 0.15, 0.11]} scale={[0.15, 0.095, 0.125]} />
          <mesh ref={throatRef} geometry={geometry} material={belly} position={[0, 0.095, 0.17]} scale={[0.1, 0.06, 0.075]} raycast={NO_RAYCAST} />
          <FrogEye side={1} geometry={geometry} skin={skin} iris={iris} pupil={pupil} eyesRef={eyesRef} />
          <FrogEye side={-1} geometry={geometry} skin={skin} iris={iris} pupil={pupil} eyesRef={eyesRef} />
        </group>
      </group>
    </group>
  );
}

// --- Fish -----------------------------------------------------------------

const FISH_VERTEX = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  uniform float uSwimPhase;
  uniform float uLength;
  varying vec2 vUv;
  varying vec3 vWorldPosition;

  void main() {
    vec3 pos = position;
    float along = uv.y;            // 0 tail tip, 1 head
    float tail = 1.0 - along;
    pos.x += sin(along * 5.5 - uSwimPhase) * 0.09 * uLength * pow(tail, 1.6);
    vec4 world = modelMatrix * vec4(pos, 1.0);
    vUv = uv;
    vWorldPosition = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

function createFishFragment(lightSlots, noiseGlsl, fireflyGlsl) {
  return /* glsl */ `
    #include <common>
    #include <fog_pars_fragment>
    uniform float uTime;
    uniform float uDepth;
    uniform float uSpots;
    uniform vec3 uBackColor;
    uniform vec3 uBodyColor;
    uniform vec3 uWaterColor;
    varying vec2 vUv;
    varying vec3 vWorldPosition;

    ${noiseGlsl}
    ${fireflyGlsl}

    void main() {
      // Deeper fish wobble more, like seen through moving water.
      float wobble = (pondNoise(vWorldPosition.xz * 6.0 + uTime * 0.6) - 0.5) * 0.12 * uDepth;
      float u = (vUv.x - 0.5) * 2.0 + wobble;
      float v = 1.0 - vUv.y; // 0 head, 1 tail tip
      float au = abs(u);

      // Body: full near the head, tapering to the tail.
      float t = clamp(v / 0.7, 0.0, 1.0);
      float bodyHalf = 0.56 * pow(sin(PI * (0.05 + t * 0.95)), 0.6) * (1.0 - 0.4 * t);
      float body = (v < 0.72) ? bodyHalf - au : -1.0;

      // Forked tail fan.
      float s = clamp((v - 0.64) / 0.36, 0.0, 1.0);
      float tailHalf = mix(0.1, 0.78, smoothstep(0.0, 1.0, s));
      float notch = smoothstep(0.55, 1.0, s) * 0.5;
      float tail = (v > 0.64) ? min(tailHalf - au, au - notch) : -1.0;

      // Small side fins.
      float fin = 0.22 - length(vec2((au - 0.5) / 0.42, (v - 0.3) / 0.09));

      float shape = max(max(body, tail), fin * 0.5);
      float softness = mix(0.035, 0.16, uDepth);
      float mask = smoothstep(-softness, softness, shape);
      if (mask < 0.01) {
        discard;
      }

      vec3 color = mix(uBackColor, uBodyColor, smoothstep(0.0, 0.42, au));
      float spots = smoothstep(0.55, 0.7, pondNoise(vUv * vec2(4.0, 9.0) + 3.1)) * uSpots;
      color = mix(color, vec3(0.92, 0.88, 0.8), spots * 0.6);
      color = mix(color, uBodyColor * 0.6, smoothstep(0.7, 1.0, v) * 0.4);

      // Deep fish fade into the water; shallow fish pick up firefly light.
      color *= mix(1.0, 0.6, uDepth);
      color = mix(color, uWaterColor, uDepth * 0.35);
      color += uFireflyColor * fireflyLight(vWorldPosition, 10.0) * (1.0 - uDepth) * 0.6;

      gl_FragColor = vec4(color, mask * mix(0.94, 0.62, uDepth));
      #include <fog_fragment>
      #include <colorspace_fragment>
    }
  `;
}

const RIPPLE_FRAGMENT = /* glsl */ `
  uniform float uProgress;
  uniform float uStrength;
  uniform vec3 uColor;
  varying vec2 vUv;

  float ring(float r, float radius, float width) {
    return smoothstep(width, 0.0, abs(r - radius));
  }

  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float p = uProgress;
    float fade = (1.0 - p) * (1.0 - p);
    float a = ring(r, p, 0.035) + ring(r, p * 0.62, 0.03) * 0.6 + ring(r, p * 0.3, 0.025) * 0.35;
    gl_FragColor = vec4(uColor, a * fade * uStrength * 0.55);
    #include <colorspace_fragment>
  }
`;

const RIPPLE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export function Fish({ shared, glsl, hiveRef, sceneRetired }) {
  const schoolRef = useRef(null);
  if (schoolRef.current === null) {
    schoolRef.current = createFishSchool();
  }

  const fishAssets = useMemo(() => {
    const fragmentShader = createFishFragment(glsl.lightSlots, glsl.noise, glsl.fireflyLight);
    return schoolRef.current.map((fish) => {
      const { look } = fish;
      const geometry = new THREE.PlaneGeometry(look.length * 0.62, look.length, 1, 24);
      // Lay flat with the head (uv.y = 1) toward local +z, the swim direction.
      geometry.rotateX(Math.PI / 2);
      const material = new THREE.ShaderMaterial({
        vertexShader: FISH_VERTEX,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        uniforms: {
          ...THREE.UniformsLib.fog,
          uTime: shared.uTime,
          uFireflies: shared.uFireflies,
          uFireflyColor: shared.uFireflyColor,
          uSwimPhase: { value: 0 },
          uLength: { value: look.length },
          uDepth: { value: 1 },
          uSpots: { value: look.seed === 11 ? 1 : 0 },
          uBackColor: { value: new THREE.Color(look.back) },
          uBodyColor: { value: new THREE.Color(look.body) },
          uWaterColor: { value: new THREE.Color("#0b1d3a") },
        },
      });
      return { geometry, material };
    });
  }, [glsl, shared]);

  const ripples = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(1, 1);
    geometry.rotateX(-Math.PI / 2);
    const pool = Array.from({ length: RIPPLE_POOL }, () => ({
      age: RIPPLE_SECONDS,
      material: new THREE.ShaderMaterial({
        vertexShader: RIPPLE_VERTEX,
        fragmentShader: RIPPLE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uProgress: { value: 1 },
          uStrength: { value: 0 },
          uColor: { value: new THREE.Color("#d6e6ff") },
        },
      }),
    }));
    return { geometry, pool, next: 0 };
  }, []);

  useEffect(
    () => () => {
      fishAssets.forEach(({ geometry, material }) => {
        geometry.dispose();
        material.dispose();
      });
      ripples.geometry.dispose();
      ripples.pool.forEach((ripple) => ripple.material.dispose());
    },
    [fishAssets, ripples],
  );

  const fishRefs = useRef([]);
  const rippleRefs = useRef([]);

  useFrame((_, rawDelta) => {
    if (sceneRetired) {
      return;
    }
    const delta = Math.min(rawDelta, 0.05);
    const events = stepFishSchool(schoolRef.current, delta, hiveRef.current);

    schoolRef.current.forEach((fish, index) => {
      const mesh = fishRefs.current[index];
      if (!mesh) {
        return;
      }
      mesh.position.set(fish.x, NIGHT_POND.waterY + 0.003, fish.z);
      mesh.rotation.y = fish.heading;
      const scale = 1 + (1 - fish.depth) * 0.08;
      mesh.scale.setScalar(scale);
      const uniforms = mesh.material.uniforms;
      uniforms.uDepth.value = fish.depth;
      uniforms.uSwimPhase.value = fish.swimPhase;
    });

    for (const event of events) {
      const ripple = ripples.pool[ripples.next];
      ripples.next = (ripples.next + 1) % RIPPLE_POOL;
      ripple.age = 0;
      ripple.strength = event.strength;
      const mesh = rippleRefs.current[ripples.pool.indexOf(ripple)];
      if (mesh) {
        mesh.position.set(event.x, NIGHT_POND.waterY + 0.005, event.z);
      }
    }

    ripples.pool.forEach((ripple, index) => {
      const mesh = rippleRefs.current[index];
      if (!mesh) {
        return;
      }
      ripple.age = Math.min(RIPPLE_SECONDS, ripple.age + delta);
      const progress = ripple.age / RIPPLE_SECONDS;
      mesh.visible = progress < 1;
      mesh.scale.setScalar(2.2);
      ripple.material.uniforms.uProgress.value = progress;
      ripple.material.uniforms.uStrength.value = ripple.strength ?? 0;
    });
  });

  return (
    <group name="night-pond-fish">
      {fishAssets.map(({ geometry, material }, index) => (
        <mesh
          key={index}
          ref={(mesh) => {
            fishRefs.current[index] = mesh;
          }}
          geometry={geometry}
          material={material}
          renderOrder={1}
          frustumCulled={false}
          raycast={NO_RAYCAST}
        />
      ))}
      {ripples.pool.map((ripple, index) => (
        <mesh
          key={`ripple-${index}`}
          ref={(mesh) => {
            rippleRefs.current[index] = mesh;
          }}
          geometry={ripples.geometry}
          material={ripple.material}
          visible={false}
          renderOrder={2}
          frustumCulled={false}
          raycast={NO_RAYCAST}
        />
      ))}
    </group>
  );
}

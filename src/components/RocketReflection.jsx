import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  ROCKET_HEIGHT,
  ROCKET_PHASE,
  ROCKET_REFLECTION,
  ROCKET_SHAPE,
} from "../rocketJourney.js";

// The rocket's reflection, painted on the pond as a decal. It is a click
// target: clicking it starts the flight to the real rocket.

const REFLECTION_VERTEX = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const REFLECTION_FRAGMENT = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>

  uniform float uTime;
  uniform float uHover;
  uniform float uOpacity;
  uniform vec2 uPlaneSize;
  uniform float uScale;
  uniform float uBaseOffset;
  uniform float uRadius;
  uniform float uBoosterOffset;
  uniform float uFirstStage;
  uniform float uInterstage;
  uniform float uCapsuleStart;
  uniform float uCapsuleEnd;
  uniform float uCapsuleTop;
  uniform float uHeight;
  uniform float uBoosterNose;
  uniform vec3 uBodyColor;
  uniform vec3 uBandColor;
  uniform vec3 uLightColor;

  varying vec2 vUv;

  float box(vec2 p, vec2 halfSize) {
    vec2 d = abs(p) - halfSize;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  }

  // Tapered section between y0 and y1 with radius r0 -> r1.
  float taper(vec2 p, float y0, float y1, float r0, float r1) {
    float t = clamp((p.y - y0) / (y1 - y0), 0.0, 1.0);
    float r = mix(r0, r1, t);
    float side = abs(p.x) - r;
    float ends = max(y0 - p.y, p.y - y1);
    return max(side, ends);
  }

  void main() {
    // Plane v = 1 is the far side of the pond, where the rocket's base is.
    float along = (1.0 - vUv.y) * uPlaneSize.y;
    vec2 p = vec2((vUv.x - 0.5) * uPlaneSize.x, along - uBaseOffset) / uScale;

    // Water ripples break the reflection into wavering strokes.
    float wobble = sin(p.y * 7.0 + uTime * 1.6) * 0.035 + sin(p.y * 17.0 - uTime * 2.3) * 0.015;
    p.x += wobble * (0.4 + p.y * 0.25);
    float strokes = 0.72 + 0.28 * smoothstep(-0.5, 0.8, sin(p.y * 64.0 + sin(p.x * 3.0 + uTime) * 1.5));

    float core = box(p - vec2(0.0, uCapsuleStart * 0.5), vec2(uRadius, uCapsuleStart * 0.5));
    float capsule = taper(p, uCapsuleStart, uCapsuleEnd, uRadius, uCapsuleTop);
    float nose = taper(p, uCapsuleEnd, uHeight, uCapsuleTop, 0.0);
    vec2 boosterP = vec2(abs(p.x) - uBoosterOffset, p.y);
    float booster = box(boosterP - vec2(0.0, uFirstStage * 0.5), vec2(uRadius, uFirstStage * 0.5));
    float boosterNose = taper(boosterP, uFirstStage, uFirstStage + uBoosterNose, uRadius, 0.0);
    float rocket = min(min(min(core, capsule), nose), min(booster, boosterNose));

    float band = step(uFirstStage, p.y) * step(p.y, uFirstStage + uInterstage) * step(abs(p.x), uRadius);
    float window = 1.0 - smoothstep(0.03, 0.045, length(p - vec2(0.0, uCapsuleStart + 0.16)));

    float edge = 0.02;
    float inside = 1.0 - smoothstep(-edge, edge, rocket);

    vec3 color = mix(uBodyColor, uBandColor, band);
    color = mix(color, uLightColor, window * 0.8);
    color *= strokes * (1.0 + uHover * 0.5);

    // The reflection fades toward the viewer, away from the mirrored base.
    float fade = 1.0 - smoothstep(0.35, 1.05, p.y / uHeight) * 0.6;
    float alpha = inside * fade * (0.5 + uHover * 0.3);

    // Pad lights along the far shoreline.
    float padLine = (1.0 - smoothstep(0.0, 0.05, abs(p.y + 0.1))) * (1.0 - smoothstep(0.6, 1.4, abs(p.x)));
    padLine *= 0.5 + 0.5 * sin(p.x * 30.0 + uTime * 1.2);
    color += uLightColor * padLine * 0.8;
    alpha = max(alpha, padLine * 0.55);

    // Soft glow when hovered.
    float glow = exp(-max(rocket, 0.0) * 9.0) * uHover * 0.22;
    color += uBodyColor * glow;
    alpha = max(alpha, glow);

    gl_FragColor = vec4(color, alpha * uOpacity);
    #include <fog_fragment>
  }
`;

const REFLECTION_SCALE = (ROCKET_REFLECTION.length - 0.25) / ROCKET_HEIGHT;

export default function RocketReflection({ motionRef, onActivate, onHoverChange }) {
  const geometry = useMemo(() => {
    const plane = new THREE.PlaneGeometry(
      ROCKET_REFLECTION.width,
      ROCKET_REFLECTION.length,
    );
    plane.rotateX(-Math.PI / 2);
    return plane;
  }, []);

  const material = useMemo(() => {
    const capsuleStart =
      ROCKET_SHAPE.firstStageHeight +
      ROCKET_SHAPE.interstageHeight +
      ROCKET_SHAPE.secondStageHeight +
      ROCKET_SHAPE.trunkHeight;
    return new THREE.ShaderMaterial({
      vertexShader: REFLECTION_VERTEX,
      fragmentShader: REFLECTION_FRAGMENT,
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: {
        ...THREE.UniformsLib.fog,
        uTime: { value: 0 },
        uHover: { value: 0 },
        uOpacity: { value: 1 },
        uPlaneSize: {
          value: new THREE.Vector2(
            ROCKET_REFLECTION.width,
            ROCKET_REFLECTION.length,
          ),
        },
        uScale: { value: REFLECTION_SCALE },
        uBaseOffset: { value: 0.12 },
        uRadius: { value: ROCKET_SHAPE.radius },
        uBoosterOffset: { value: ROCKET_SHAPE.boosterOffset },
        uFirstStage: { value: ROCKET_SHAPE.firstStageHeight },
        uInterstage: { value: ROCKET_SHAPE.interstageHeight },
        uCapsuleStart: { value: capsuleStart },
        uCapsuleEnd: { value: capsuleStart + ROCKET_SHAPE.capsuleHeight },
        uCapsuleTop: { value: ROCKET_SHAPE.capsuleTopRadius },
        uHeight: { value: ROCKET_HEIGHT },
        uBoosterNose: { value: ROCKET_SHAPE.boosterNoseHeight },
        // Sky-tinted: a reflection is dimmer and bluer than the rocket.
        uBodyColor: { value: new THREE.Color("#9fb2d6") },
        uBandColor: { value: new THREE.Color("#1a2130") },
        uLightColor: { value: new THREE.Color("#ffd89a") },
      },
    });
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const motion = motionRef.current;
    const uniforms = material.uniforms;
    uniforms.uTime.value += delta;
    uniforms.uHover.value = THREE.MathUtils.damp(
      uniforms.uHover.value,
      motion.reflectionHover,
      10,
      delta,
    );
    // Fade out early in the flight so the decal never reads as flat.
    uniforms.uOpacity.value = 1 - THREE.MathUtils.smoothstep(motion.toRocket, 0.05, 0.4);
  });

  const isClickable = () => motionRef.current.phase === ROCKET_PHASE.POND;

  return (
    <mesh
      name="rocket-reflection"
      geometry={geometry}
      material={material}
      position={[ROCKET_REFLECTION.x, -0.855, ROCKET_REFLECTION.z]}
      renderOrder={2}
      onPointerOver={(event) => {
        event.stopPropagation();
        if (isClickable()) {
          onHoverChange("reflection");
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
  );
}

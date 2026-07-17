import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  DARK_POOL_CAMERA,
  DARK_POOL_RENDERER_OPTIONS,
  getDarkPoolCameraDistance,
  getDarkPoolCameraPosition,
  supportsDarkPoolWebGL,
} from "../darkPoolRuntime.js";

const clamp = THREE.MathUtils.clamp;
const damp = THREE.MathUtils.damp;
const smoothstep = THREE.MathUtils.smoothstep;
const INITIAL_CAMERA_POSITION = getDarkPoolCameraPosition(
  DARK_POOL_CAMERA.dormantElevationDegrees,
);

const LOTUS_SHELL = Object.freeze([
  ...Array.from({ length: 5 }, (_, index) => ({
    id: `outer-${index}`,
    angle: (index / 5) * Math.PI * 2,
    scale: 1,
    openAngle: 1.12,
    delay: index * 0.035,
    color: "#82b9ad",
  })),
  ...Array.from({ length: 5 }, (_, index) => ({
    id: `inner-${index}`,
    angle: ((index + 0.5) / 5) * Math.PI * 2,
    scale: 0.76,
    openAngle: 0.82,
    delay: 0.12 + index * 0.028,
    color: "#b7d5cc",
  })),
]);

const waterVertexShader = `
  uniform vec2 uPointer;
  uniform float uResponse;
  uniform float uCue;
  uniform float uPressure;
  varying vec2 vUv;
  varying float vLift;

  void main() {
    vUv = uv;
    vec2 centered = uv - 0.5;
    vec2 pointerDelta = centered - uPointer;
    float localField = exp(-24.0 * dot(pointerDelta, pointerDelta));
    float centerField = exp(-36.0 * dot(centered, centered));
    float ring = sin(length(pointerDelta) * 58.0 - uPressure * 6.0) * 0.5 + 0.5;
    float lift = localField * ring * uResponse * 0.055;
    lift += centerField * (uCue * 0.045 - uPressure * 0.07);

    vec3 displaced = position;
    displaced.z += lift;
    vLift = lift;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const waterFragmentShader = `
  uniform vec2 uPointer;
  uniform float uResponse;
  uniform float uCue;
  uniform float uIntent;
  uniform float uPressure;
  varying vec2 vUv;
  varying float vLift;

  void main() {
    vec2 centered = vUv - 0.5;
    vec2 pointerDelta = centered - uPointer;
    float localField = exp(-22.0 * dot(pointerDelta, pointerDelta));
    float centerField = exp(-34.0 * dot(centered, centered));
    float radius = length(centered);
    float contourBand = abs(fract(radius * 18.0 - uPressure * 0.28) - 0.5);
    float contour = 1.0 - smoothstep(0.035, 0.1, contourBand);
    contour *= 1.0 - smoothstep(0.1, 0.7, radius);

    vec3 pelagic = vec3(0.008, 0.043, 0.052);
    vec3 deepWater = vec3(0.027, 0.125, 0.137);
    vec3 sonar = vec3(0.416, 0.776, 0.733);
    vec3 color = mix(pelagic, deepWater, 0.23 + contour * 0.08);
    color += sonar * localField * uResponse * 0.24;
    color += sonar * centerField * (uCue * 0.16 + uIntent * 0.2);
    color += sonar * max(vLift, 0.0) * 1.6;

    float vignette = 1.0 - smoothstep(0.2, 0.72, radius);
    color *= 0.58 + vignette * 0.42;
    gl_FragColor = vec4(color, 1.0);
  }
`;

function createPetalGeometry() {
  const lengthSegments = 18;
  const widthSegments = 6;
  const positions = [];
  const indices = [];
  const uvs = [];

  for (let row = 0; row <= lengthSegments; row += 1) {
    const v = row / lengthSegments;
    const width = Math.pow(Math.sin(Math.PI * v), 0.72) * 0.62;
    const length = v * 1.72;
    const tipCurl = v * v * 0.18;

    for (let column = 0; column <= widthSegments; column += 1) {
      const u = (column / widthSegments) * 2 - 1;
      const rib = 1 - u * u;
      positions.push(
        u * width,
        length,
        rib * Math.sin(Math.PI * v) * 0.18 + tipCurl,
      );
      uvs.push(column / widthSegments, v);
    }
  }

  const stride = widthSegments + 1;
  for (let row = 0; row < lengthSegments; row += 1) {
    for (let column = 0; column < widthSegments; column += 1) {
      const a = row * stride + column;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function createRuntimeState() {
  return {
    pointerX: 0,
    pointerY: 0,
    response: 0,
    intent: 0,
    cue: 0,
    recognition: 0,
    pressure: 0,
    rise: 0,
    cameraTopDown: 0,
    open: 0,
    settle: 0,
  };
}

function SceneBridge({ invalidateRef, onReady, onRuntimeFailure }) {
  const invalidate = useThree((state) => state.invalidate);
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const canvas = gl.domElement;
    const handleContextLost = (event) => {
      event.preventDefault();
      onRuntimeFailure(new Error("Dark Pool WebGL context was lost."));
    };

    invalidateRef.current = invalidate;
    canvas.addEventListener("webglcontextlost", handleContextLost, false);
    onReady();
    invalidate();

    return () => {
      canvas.removeEventListener("webglcontextlost", handleContextLost, false);
      if (invalidateRef.current === invalidate) {
        invalidateRef.current = null;
      }
    };
  }, [gl, invalidate, invalidateRef, onReady, onRuntimeFailure]);

  return null;
}

function RuntimeController({ motionRef, runtimeRef }) {
  const invalidate = useThree((state) => state.invalidate);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const motion = motionRef.current;
    const runtime = runtimeRef.current;
    const targetIntent = Math.max(motion.hover, motion.focus);
    const targetResponse = motion.pointerActive;

    runtime.pointerX = damp(runtime.pointerX, motion.pointerX, 5.8, delta);
    runtime.pointerY = damp(runtime.pointerY, motion.pointerY, 5.8, delta);
    runtime.response = damp(runtime.response, targetResponse, 4.2, delta);
    runtime.intent = damp(runtime.intent, targetIntent, 9.5, delta);
    runtime.cue = damp(runtime.cue, motion.cue, 8, delta);
    runtime.recognition = damp(
      runtime.recognition,
      motion.recognition,
      9,
      delta,
    );
    runtime.pressure = damp(runtime.pressure, motion.pressure, 12, delta);
    runtime.rise = damp(runtime.rise, motion.rise, 9, delta);
    runtime.cameraTopDown = damp(
      runtime.cameraTopDown,
      motion.cameraTopDown,
      6,
      delta,
    );
    runtime.open = damp(runtime.open, motion.open, 8, delta);
    runtime.settle = damp(runtime.settle, motion.settle, 7, delta);

    const stillMoving =
      Math.abs(runtime.pointerX - motion.pointerX) > 0.0005 ||
      Math.abs(runtime.pointerY - motion.pointerY) > 0.0005 ||
      Math.abs(runtime.response - targetResponse) > 0.0005 ||
      Math.abs(runtime.intent - targetIntent) > 0.0005 ||
      Math.abs(runtime.cue - motion.cue) > 0.0005 ||
      Math.abs(runtime.recognition - motion.recognition) > 0.0005 ||
      Math.abs(runtime.pressure - motion.pressure) > 0.0005 ||
      Math.abs(runtime.rise - motion.rise) > 0.0005 ||
      Math.abs(runtime.cameraTopDown - motion.cameraTopDown) > 0.0005 ||
      Math.abs(runtime.open - motion.open) > 0.0005 ||
      Math.abs(runtime.settle - motion.settle) > 0.0005;

    if (stillMoving) {
      invalidate();
    }
  }, -2);

  return null;
}

function WaterSurface({ runtimeRef }) {
  const materialRef = useRef(null);
  const uniforms = useMemo(
    () => ({
      uPointer: { value: new THREE.Vector2(0, 0) },
      uResponse: { value: 0 },
      uCue: { value: 0 },
      uIntent: { value: 0 },
      uPressure: { value: 0 },
    }),
    [],
  );

  useFrame(() => {
    if (!materialRef.current) {
      return;
    }

    const runtime = runtimeRef.current;
    const values = materialRef.current.uniforms;
    values.uPointer.value.set(runtime.pointerX * 0.22, runtime.pointerY * 0.2);
    values.uResponse.value = runtime.response;
    values.uCue.value = runtime.cue;
    values.uIntent.value = runtime.intent;
    values.uPressure.value = runtime.pressure;
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.86, 0]}>
      <planeGeometry args={[14, 14, 56, 56]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={waterVertexShader}
        fragmentShader={waterFragmentShader}
        depthWrite
      />
    </mesh>
  );
}

function LotusForm({ runtimeRef, onActivate, onHoverChange }) {
  const groupRef = useRef(null);
  const coreRef = useRef(null);
  const hitRef = useRef(null);
  const petalRefs = useRef([]);
  const petalMaterialRefs = useRef([]);
  const edgeMaterialRefs = useRef([]);
  const petalGeometry = useMemo(() => createPetalGeometry(), []);

  useEffect(() => () => petalGeometry.dispose(), [petalGeometry]);

  useFrame((_, rawDelta) => {
    if (!groupRef.current) {
      return;
    }

    const delta = Math.min(rawDelta, 0.05);
    const runtime = runtimeRef.current;
    const prominence = clamp(
      runtime.cue * 0.38 +
        runtime.response * 0.4 +
        runtime.intent * 0.74 +
        runtime.recognition * 0.42,
      0,
      1,
    );

    groupRef.current.position.y = damp(
      groupRef.current.position.y,
      -0.64 + runtime.rise * 0.64 + runtime.intent * 0.06,
      7,
      delta,
    );
    groupRef.current.rotation.y = damp(
      groupRef.current.rotation.y,
      runtime.pointerX * 0.08 * (1 - runtime.open * 0.65),
      5,
      delta,
    );
    groupRef.current.rotation.x = damp(
      groupRef.current.rotation.x,
      -0.08 + runtime.pointerY * 0.025,
      5,
      delta,
    );
    groupRef.current.scale.setScalar(
      damp(
        groupRef.current.scale.x,
        0.88 + runtime.rise * 0.12 + runtime.intent * 0.025,
        7,
        delta,
      ),
    );

    LOTUS_SHELL.forEach((config, index) => {
      const petal = petalRefs.current[index];
      const material = petalMaterialRefs.current[index];
      const edgeMaterial = edgeMaterialRefs.current[index];
      if (!petal || !material || !edgeMaterial) {
        return;
      }

      const localOpen = smoothstep(
        runtime.open,
        config.delay,
        Math.min(1, config.delay + 0.72),
      );
      const targetRotation = 0.08 + config.openAngle * localOpen;
      const targetScale = config.scale * (1 + prominence * 0.018);

      petal.rotation.x = damp(petal.rotation.x, targetRotation, 8, delta);
      petal.position.y = damp(
        petal.position.y,
        (config.scale < 1 ? 0.04 : 0) + localOpen * 0.025,
        8,
        delta,
      );
      petal.scale.setScalar(
        damp(petal.scale.x, targetScale, 8, delta),
      );

      material.opacity = 0.2 + prominence * 0.34 + runtime.open * 0.24;
      material.emissiveIntensity =
        0.06 + prominence * 0.72 + runtime.settle * 0.16;
      material.roughness = 0.6 - prominence * 0.16;
      edgeMaterial.opacity =
        0.04 + runtime.intent * 0.78 + runtime.cue * 0.16 + runtime.open * 0.12;
    });

    if (coreRef.current) {
      coreRef.current.material.opacity =
        0.08 + prominence * 0.24 + runtime.open * 0.48;
      coreRef.current.material.emissiveIntensity =
        0.18 + prominence * 1.1 + runtime.open * 0.72;
      coreRef.current.scale.setScalar(0.38 + runtime.open * 0.24);
    }

    if (hitRef.current) {
      hitRef.current.visible = runtime.open < 0.92;
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.64, 0]} scale={0.88}>
      {LOTUS_SHELL.map((config, index) => (
        <group key={config.id} rotation={[0, config.angle, 0]}>
          <mesh
            ref={(node) => {
              petalRefs.current[index] = node;
            }}
            rotation={[0.08, 0, 0]}
            scale={config.scale}
          >
            <primitive object={petalGeometry} attach="geometry" />
            <meshStandardMaterial
              ref={(node) => {
                petalMaterialRefs.current[index] = node;
              }}
              color={config.color}
              emissive="#6ac6bb"
              emissiveIntensity={0.06}
              transparent
              opacity={0.2}
              roughness={0.6}
              metalness={0.04}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
            <lineSegments>
              <edgesGeometry args={[petalGeometry, 28]} />
              <lineBasicMaterial
                ref={(node) => {
                  edgeMaterialRefs.current[index] = node;
                }}
                color="#e8efe9"
                transparent
                opacity={0.04}
                depthWrite={false}
              />
            </lineSegments>
          </mesh>
        </group>
      ))}

      <mesh ref={coreRef} position={[0, 0.18, 0]} scale={0.38}>
        <sphereGeometry args={[0.44, 24, 16]} />
        <meshStandardMaterial
          color="#b8d8cf"
          emissive="#6ac6bb"
          emissiveIntensity={0.18}
          transparent
          opacity={0.08}
          roughness={0.52}
          depthWrite={false}
        />
      </mesh>

      <mesh
        ref={hitRef}
        position={[0, 0.72, 0]}
        scale={[1.05, 1.4, 1.05]}
        onPointerOver={(event) => {
          event.stopPropagation();
          onHoverChange(true);
        }}
        onPointerOut={(event) => {
          event.stopPropagation();
          onHoverChange(false);
        }}
        onClick={(event) => {
          event.stopPropagation();
          onActivate();
        }}
      >
        <sphereGeometry args={[0.9, 16, 12]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          colorWrite={false}
        />
      </mesh>
    </group>
  );
}

function CameraRig({ runtimeRef }) {
  const camera = useThree((state) => state.camera);
  const fog = useThree((state) => state.scene.fog);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const runtime = runtimeRef.current;
    const elevationDegrees = THREE.MathUtils.lerp(
      DARK_POOL_CAMERA.dormantElevationDegrees,
      DARK_POOL_CAMERA.activatedElevationDegrees,
      runtime.cameraTopDown,
    );
    const elevationRadians = THREE.MathUtils.degToRad(elevationDegrees);
    const orbitDistance = getDarkPoolCameraDistance(
      camera.aspect,
      runtime.cameraTopDown,
    );
    const distanceScale =
      orbitDistance / DARK_POOL_CAMERA.orbitDistance;
    const horizontalRadius =
      Math.cos(elevationRadians) * orbitDistance;
    const targetX = clamp(
      runtime.pointerX * 0.12 * (1 - runtime.cameraTopDown),
      -horizontalRadius,
      horizontalRadius,
    );
    const targetZ = Math.sqrt(
      Math.max(0, horizontalRadius ** 2 - targetX ** 2),
    );
    const targetY =
      DARK_POOL_CAMERA.target[1] +
      Math.sin(elevationRadians) * orbitDistance;

    camera.position.x = damp(
      camera.position.x,
      targetX,
      5,
      delta,
    );
    camera.position.y = damp(
      camera.position.y,
      targetY,
      5,
      delta,
    );
    camera.position.z = damp(
      camera.position.z,
      targetZ,
      5,
      delta,
    );
    camera.up.set(0, 0, -1);
    camera.lookAt(...DARK_POOL_CAMERA.target);

    if (fog?.isFog) {
      fog.near = DARK_POOL_CAMERA.fogNear * distanceScale;
      fog.far = DARK_POOL_CAMERA.fogFar * distanceScale;
    }
  });

  return null;
}

function LocalLight({ runtimeRef }) {
  const lightRef = useRef(null);

  useFrame(() => {
    if (!lightRef.current) {
      return;
    }

    const runtime = runtimeRef.current;
    lightRef.current.position.x = runtime.pointerX * 2.4;
    lightRef.current.position.z = runtime.pointerY * -1.5 + 1.4;
    lightRef.current.intensity =
      0.45 + runtime.response * 1.1 + runtime.intent * 0.75 + runtime.cue * 0.36;
  });

  return (
    <pointLight
      ref={lightRef}
      color="#6ac6bb"
      position={[0, 1.8, 1.4]}
      intensity={0.45}
      distance={7}
      decay={2}
    />
  );
}

function DarkPoolWorld({ motionRef, onActivate, onHoverChange }) {
  const runtimeRef = useRef(createRuntimeState());

  return (
    <>
      <color attach="background" args={["#020d10"]} />
      <fog
        attach="fog"
        args={[
          "#020d10",
          DARK_POOL_CAMERA.fogNear,
          DARK_POOL_CAMERA.fogFar,
        ]}
      />
      <ambientLight color="#6a9690" intensity={0.22} />
      <directionalLight
        color="#dce9e4"
        intensity={0.38}
        position={[-2.5, 4.5, 3.5]}
      />
      <RuntimeController motionRef={motionRef} runtimeRef={runtimeRef} />
      <CameraRig runtimeRef={runtimeRef} />
      <LocalLight runtimeRef={runtimeRef} />
      <WaterSurface runtimeRef={runtimeRef} />
      <LotusForm
        runtimeRef={runtimeRef}
        onActivate={onActivate}
        onHoverChange={onHoverChange}
      />
    </>
  );
}

function RuntimeUnavailable({ onRuntimeFailure }) {
  const reportedRef = useRef(false);

  useEffect(() => {
    if (!reportedRef.current) {
      reportedRef.current = true;
      onRuntimeFailure(new Error("Dark Pool WebGL2 renderer is unavailable."));
    }
  }, [onRuntimeFailure]);

  return null;
}

export default function DarkPoolScene({
  invalidateRef,
  motionRef,
  onActivate,
  onHoverChange,
  onReady,
  onRuntimeFailure,
}) {
  const webglAvailable = useMemo(
    () => supportsDarkPoolWebGL(globalThis.document),
    [],
  );

  if (!webglAvailable) {
    return <RuntimeUnavailable onRuntimeFailure={onRuntimeFailure} />;
  }

  return (
    <Canvas
      className="dark-pool-canvas"
      camera={{
        position: INITIAL_CAMERA_POSITION,
        up: [0, 0, -1],
        fov: DARK_POOL_CAMERA.fovDegrees,
        near: 0.1,
        far: 40,
      }}
      dpr={[1, 1.4]}
      frameloop="demand"
      gl={DARK_POOL_RENDERER_OPTIONS}
    >
      <SceneBridge
        invalidateRef={invalidateRef}
        onReady={onReady}
        onRuntimeFailure={onRuntimeFailure}
      />
      <DarkPoolWorld
        motionRef={motionRef}
        onActivate={onActivate}
        onHoverChange={onHoverChange}
      />
    </Canvas>
  );
}

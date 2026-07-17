import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const foam = new THREE.Color("#d9e4df");
const signal = new THREE.Color("#ef7d43");
const sonar = new THREE.Color("#668b9a");

const clamp = THREE.MathUtils.clamp;
const damp = THREE.MathUtils.damp;
const lerp = THREE.MathUtils.lerp;
const smoothstep = THREE.MathUtils.smoothstep;

function FrameController({ progressRef, probeRef, motionRef }) {
  const invalidate = useThree((state) => state.invalidate);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const probe = probeRef.current;
    const motion = motionRef.current;
    const progress = clamp(progressRef.current.value, 0, 1);

    if (probe.lastMoveTime !== motion.lastMoveTime) {
      motion.lastMoveTime = probe.lastMoveTime;
      motion.idleTime = 0;
    } else {
      motion.idleTime += delta;
    }

    const resolving = !probe.active || motion.idleTime >= 0.14;
    const inputStrength = probe.active && !resolving ? 1 : 0;
    const previousProgress = motion.progress;

    motion.x = damp(motion.x, probe.targetX, 14, delta);
    motion.y = damp(motion.y, probe.targetY, 14, delta);
    motion.velocityX = damp(motion.velocityX, probe.velocityX * inputStrength, 18, delta);
    motion.velocityY = damp(motion.velocityY, probe.velocityY * inputStrength, 18, delta);
    motion.speed = damp(motion.speed, probe.speed * inputStrength, resolving ? 10 : 20, delta);
    motion.settle = damp(motion.settle, resolving ? 1 : 0, resolving ? 8 : 24, delta);
    motion.progress = progress;
    motion.active = probe.active;

    const stillMoving =
      Math.abs(motion.x - probe.targetX) > 0.0008 ||
      Math.abs(motion.y - probe.targetY) > 0.0008 ||
      Math.abs(motion.velocityX) > 0.0008 ||
      Math.abs(motion.velocityY) > 0.0008 ||
      motion.speed > 0.0008 ||
      Math.abs(motion.settle - (resolving ? 1 : 0)) > 0.0008 ||
      Math.abs(previousProgress - progress) > 0.0001;

    if (stillMoving || motion.idleTime < 0.72) invalidate();
  }, -1);

  return null;
}

function CameraRig({ motionRef, quality }) {
  const camera = useThree((state) => state.camera);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const motion = motionRef.current;
    const decision = smoothstep(motion.progress, 0.54, 0.94);
    const pointerBias = quality === "full" ? 1 : 0;
    const targetX = decision * 0.28 + motion.x * 0.1 * pointerBias;
    const targetY = 0.55 - decision * 0.3 + motion.y * 0.07 * pointerBias;
    const targetZ = 7.35 - decision * 0.65;

    camera.position.x = damp(camera.position.x, targetX, 6, delta);
    camera.position.y = damp(camera.position.y, targetY, 6, delta);
    camera.position.z = damp(camera.position.z, targetZ, 6, delta);
    camera.lookAt(0, 0, 0);
  });

  return null;
}

function SignalParticles({ motionRef, quality }) {
  const pointsRef = useRef(null);
  const materialRef = useRef(null);

  const particleData = useMemo(() => {
    const columns = quality === "full" ? 40 : 30;
    const rows = quality === "full" ? 24 : 16;
    const count = columns * rows;
    const base = new Float32Array(count * 3);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    for (let index = 0; index < count; index += 1) {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x = (column / (columns - 1) - 0.5) * 11;
      const y = (row / (rows - 1) - 0.5) * 6.4;
      const ripple = Math.sin(column * 0.58) * 0.14 + Math.cos(row * 0.72) * 0.1;
      const jitter = Math.sin(index * 12.9898) * 0.045;
      const offset = index * 3;

      base[offset] = x + jitter;
      base[offset + 1] = y - jitter * 0.6;
      base[offset + 2] = ripple + Math.sin(index * 0.37) * 0.06;
      positions[offset] = base[offset];
      positions[offset + 1] = base[offset + 1];
      positions[offset + 2] = base[offset + 2];
      colors[offset] = sonar.r;
      colors[offset + 1] = sonar.g;
      colors[offset + 2] = sonar.b;
    }

    return { base, colors, count, positions };
  }, [quality]);

  useFrame((_, rawDelta) => {
    if (!pointsRef.current || !materialRef.current) return;

    const delta = Math.min(rawDelta, 0.05);
    const motion = motionRef.current;
    const positionAttribute = pointsRef.current.geometry.getAttribute("position");
    const colorAttribute = pointsRef.current.geometry.getAttribute("color");
    const positions = positionAttribute.array;
    const colors = colorAttribute.array;
    const probeX = motion.x * 4.6;
    const probeY = motion.y * 2.65;
    const radius = 1.05 + motion.speed * 0.75;
    const radiusInverse = 1 / radius;
    const fieldClarity = smoothstep(motion.progress, 0.1, 0.72);

    for (let index = 0; index < particleData.count; index += 1) {
      const offset = index * 3;
      const baseX = particleData.base[offset];
      const baseY = particleData.base[offset + 1];
      const baseZ = particleData.base[offset + 2];
      const distanceX = baseX - probeX;
      const distanceY = baseY - probeY;
      const distance = Math.sqrt(distanceX * distanceX + distanceY * distanceY);
      const rawInfluence = clamp(1 - distance * radiusInverse, 0, 1);
      const influence = rawInfluence * rawInfluence * (3 - 2 * rawInfluence);
      const resolved = influence * (0.22 + motion.settle * 0.78);
      const dispersion = influence * motion.speed * 0.34;
      const lateralNoise = Math.sin(index * 8.173) * dispersion;
      const verticalNoise = Math.cos(index * 5.927) * dispersion;
      const signalWeight = clamp((influence - 0.68) / 0.32, 0, 1) * motion.settle;
      const foamWeight = clamp(fieldClarity * 0.58 + resolved * 0.42, 0, 1);
      const baseRed = lerp(sonar.r, foam.r, foamWeight);
      const baseGreen = lerp(sonar.g, foam.g, foamWeight);
      const baseBlue = lerp(sonar.b, foam.b, foamWeight);

      positions[offset] = baseX + lateralNoise * 0.22 + motion.velocityX * dispersion * 0.18;
      positions[offset + 1] = baseY + verticalNoise * 0.22 + motion.velocityY * dispersion * 0.18;
      positions[offset + 2] = lerp(baseZ, 0.035, resolved) + dispersion * 0.08;

      colors[offset] = lerp(baseRed, signal.r, signalWeight);
      colors[offset + 1] = lerp(baseGreen, signal.g, signalWeight);
      colors[offset + 2] = lerp(baseBlue, signal.b, signalWeight);
    }

    positionAttribute.needsUpdate = true;
    colorAttribute.needsUpdate = true;
    pointsRef.current.rotation.x = damp(
      pointsRef.current.rotation.x,
      lerp(-0.52, -0.18, smoothstep(motion.progress, 0.18, 0.78)),
      7,
      delta,
    );
    pointsRef.current.rotation.z = damp(
      pointsRef.current.rotation.z,
      motion.velocityX * 0.012,
      10,
      delta,
    );
    materialRef.current.size = damp(
      materialRef.current.size,
      0.035 + fieldClarity * 0.016 + motion.settle * 0.004,
      8,
      delta,
    );
  });

  return (
    <points ref={pointsRef} frustumCulled={false} rotation={[-0.52, 0, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[particleData.positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[particleData.colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        ref={materialRef}
        size={0.035}
        sizeAttenuation
        transparent
        opacity={0.84}
        depthWrite={false}
        vertexColors
      />
    </points>
  );
}

function DetectionTarget({ motionRef, quality }) {
  const targetRef = useRef(null);
  const edgesRef = useRef(null);
  const innerRingRef = useRef(null);
  const outerRingRef = useRef(null);
  const boxGeometry = useMemo(() => new THREE.BoxGeometry(0.92, 0.92, 0.92), []);

  useEffect(() => () => boxGeometry.dispose(), [boxGeometry]);

  useFrame((_, rawDelta) => {
    if (!targetRef.current) return;

    const delta = Math.min(rawDelta, 0.05);
    const motion = motionRef.current;
    const chapterVisibility = 0.18 + smoothstep(motion.progress, 0.16, 0.43) * 0.82;
    const visibility = clamp(
      chapterVisibility + motion.speed * 0.15 + motion.settle * 0.08,
      0,
      1,
    );
    const targetScale = 0.82 + motion.speed * 0.34 + motion.settle * 0.08;

    targetRef.current.position.x = damp(
      targetRef.current.position.x,
      motion.x * 4.6,
      18,
      delta,
    );
    targetRef.current.position.y = damp(
      targetRef.current.position.y,
      motion.y * 2.65,
      18,
      delta,
    );
    targetRef.current.scale.setScalar(
      damp(targetRef.current.scale.x, targetScale, motion.speed > 0.05 ? 18 : 8, delta),
    );

    if (edgesRef.current) {
      edgesRef.current.material.opacity = visibility * (0.42 + motion.settle * 0.48);
    }
    if (innerRingRef.current) {
      innerRingRef.current.material.opacity = visibility * (0.22 + motion.settle * 0.5);
      innerRingRef.current.scale.setScalar(1 + motion.speed * 0.22);
    }
    if (outerRingRef.current) {
      outerRingRef.current.material.opacity = visibility * (0.1 + motion.speed * 0.42);
      outerRingRef.current.scale.setScalar(1.14 + motion.speed * 0.5);
    }
  });

  return (
    <group ref={targetRef} position={[1.6, 0.18, 0.78]}>
      <lineSegments ref={edgesRef}>
        <edgesGeometry args={[boxGeometry]} />
        <lineBasicMaterial color={signal} transparent opacity={0.35} />
      </lineSegments>
      <mesh ref={innerRingRef} position={[0, 0, 0.05]}>
        <ringGeometry args={[0.62, 0.65, quality === "full" ? 64 : 32]} />
        <meshBasicMaterial
          color={foam}
          transparent
          opacity={0.28}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={outerRingRef} position={[0, 0, 0.04]}>
        <ringGeometry args={[0.77, 0.785, quality === "full" ? 64 : 32]} />
        <meshBasicMaterial
          color={signal}
          transparent
          opacity={0.12}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function FeatureStack({ motionRef, quality }) {
  const groupRef = useRef(null);
  const tileCount = quality === "full" ? 24 : 12;

  useFrame((_, rawDelta) => {
    if (!groupRef.current) return;

    const delta = Math.min(rawDelta, 0.05);
    const motion = motionRef.current;
    const enter = smoothstep(motion.progress, 0.23, 0.4);
    const leave = 1 - smoothstep(motion.progress, 0.56, 0.72);
    const visibility = clamp(enter * leave, 0, 1);

    groupRef.current.rotation.y = damp(
      groupRef.current.rotation.y,
      -0.36 + motion.progress * 0.22,
      7,
      delta,
    );
    groupRef.current.rotation.x = damp(groupRef.current.rotation.x, -0.18, 7, delta);
    groupRef.current.position.z = damp(groupRef.current.position.z, -0.1 + enter * 0.45, 7, delta);
    for (let index = 0; index < groupRef.current.children.length; index += 1) {
      const tile = groupRef.current.children[index];
      tile.material.opacity = visibility * (0.16 + (index % 4) * 0.055);
      tile.position.z = (index % 3) * 0.07 + motion.settle * Math.sin(index * 1.73) * 0.035;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, -0.1]}>
      {Array.from({ length: tileCount }, (_, index) => {
        const columns = 6;
        const rows = tileCount / columns;
        const column = index % columns;
        const row = Math.floor(index / columns);
        return (
          <mesh
            key={index}
            position={[
              (column - (columns - 1) / 2) * 0.72,
              (row - (rows - 1) / 2) * 0.72,
              (index % 3) * 0.07,
            ]}
          >
            <planeGeometry args={[0.58, 0.58]} />
            <meshBasicMaterial
              color={index % 5 === 0 ? signal : foam}
              transparent
              opacity={0}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function DecisionGraph({ motionRef }) {
  const groupRef = useRef(null);
  const lineRef = useRef(null);
  const nodes = useMemo(
    () => [
      [-2.2, 0.8, 0],
      [-1.2, -0.85, 0.4],
      [-0.35, 0.2, 0.15],
      [0.7, 1.05, 0.2],
      [1.35, -0.5, 0.35],
      [2.25, 0.45, 0],
      [0.15, -1.35, 0.25],
      [-1.7, 1.65, -0.1],
    ],
    [],
  );
  const linePositions = useMemo(() => {
    const links = [
      [0, 2],
      [1, 2],
      [2, 3],
      [2, 4],
      [2, 6],
      [3, 5],
      [4, 5],
      [0, 7],
    ];
    return new Float32Array(links.flatMap(([a, b]) => [...nodes[a], ...nodes[b]]));
  }, [nodes]);

  useFrame((_, rawDelta) => {
    if (!groupRef.current || !lineRef.current) return;

    const delta = Math.min(rawDelta, 0.05);
    const motion = motionRef.current;
    const visibility = smoothstep(motion.progress, 0.58, 0.82);

    groupRef.current.rotation.z = damp(
      groupRef.current.rotation.z,
      -0.08 + motion.x * 0.025,
      7,
      delta,
    );
    groupRef.current.scale.setScalar(
      damp(groupRef.current.scale.x, 0.82 + visibility * 0.18, 7, delta),
    );
    lineRef.current.material.opacity = visibility * 0.5;
    for (let index = 1; index < groupRef.current.children.length; index += 1) {
      const node = groupRef.current.children[index];
      const nodeIndex = index - 1;
      node.material.opacity = visibility * (nodeIndex === 2 || nodeIndex === 5 ? 0.94 : 0.68);
    }
  });

  return (
    <group ref={groupRef} position={[-1.25, 0, 0.4]} scale={0.82}>
      <lineSegments ref={lineRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[linePositions, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color={sonar} transparent opacity={0} />
      </lineSegments>
      {nodes.map((node, index) => (
        <mesh key={node.join("-")} position={node}>
          <sphereGeometry args={[index === 2 ? 0.17 : 0.09, 16, 16]} />
          <meshBasicMaterial
            color={index === 2 || index === 5 ? signal : foam}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function Scene({ progressRef, probeRef, quality }) {
  const motionRef = useRef({
    active: false,
    idleTime: 1,
    lastMoveTime: probeRef.current.lastMoveTime,
    progress: progressRef.current.value,
    settle: 1,
    speed: 0,
    velocityX: 0,
    velocityY: 0,
    x: probeRef.current.targetX,
    y: probeRef.current.targetY,
  });

  return (
    <>
      <FrameController progressRef={progressRef} probeRef={probeRef} motionRef={motionRef} />
      <CameraRig motionRef={motionRef} quality={quality} />
      <SignalParticles motionRef={motionRef} quality={quality} />
      <DetectionTarget motionRef={motionRef} quality={quality} />
      <FeatureStack motionRef={motionRef} quality={quality} />
      <DecisionGraph motionRef={motionRef} />
    </>
  );
}

export default function SignalScene({ progressRef, probeRef, quality, invalidateRef }) {
  useEffect(
    () => () => {
      invalidateRef.current = null;
    },
    [invalidateRef],
  );

  return (
    <Canvas
      key={quality}
      camera={{ position: [0, 0.55, 7.35], fov: 45, near: 0.1, far: 100 }}
      dpr={quality === "full" ? [1, 1.5] : 1}
      frameloop="demand"
      gl={{
        alpha: true,
        antialias: quality === "full",
        powerPreference: "high-performance",
      }}
      onCreated={({ invalidate }) => {
        invalidateRef.current = invalidate;
        invalidate();
      }}
    >
      <Scene progressRef={progressRef} probeRef={probeRef} quality={quality} />
    </Canvas>
  );
}

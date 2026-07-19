import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { DARK_POOL_PHASE } from "../darkPoolRuntime.js";

const clamp = THREE.MathUtils.clamp;
const damp = THREE.MathUtils.damp;
const smoothstep = THREE.MathUtils.smoothstep;
const AVAILABLE_COLOR = new THREE.Color("#82b9ad");
const RETRIEVED_COLOR = new THREE.Color("#dce9e4");
const NO_RAYCAST = () => null;
const PETAL_RAYCAST = THREE.Mesh.prototype.raycast;

const ORIGINAL_CLOSED_LOTUS_SHELL = Object.freeze([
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

function createPetalFibreGeometry() {
  const lengthSegments = 18;
  const positions = [];

  [-0.42, 0, 0.42].forEach((u) => {
    for (let row = 0; row < lengthSegments; row += 1) {
      [row / lengthSegments, (row + 1) / lengthSegments].forEach(
        (v) => {
          const width =
            Math.pow(Math.sin(Math.PI * v), 0.72) * 0.62;
          const rib = 1 - u * u;
          positions.push(
            u * width,
            v * 1.72,
            rib * Math.sin(Math.PI * v) * 0.18 +
              v * v * 0.18 +
              0.008,
          );
        },
      );
    }
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.computeBoundingSphere();
  return geometry;
}

function dampFeedback(feedback, key, target, smoothing, delta) {
  feedback[key] = damp(feedback[key], target, smoothing, delta);
  return Math.abs(feedback[key] - target) > 0.001;
}

export default function LotusSystem({
  centerWarmth = 0,
  interactionRef,
  layout,
  onActivate,
  onDestinationActivate,
  onHoverChange,
  phase,
  retrievedIds,
  runtimeRef,
  selectedId,
}) {
  const groupRef = useRef(null);
  const closedShellRef = useRef(null);
  const closedPetalRefs = useRef([]);
  const closedPetalMaterialRefs = useRef([]);
  const closedEdgeMaterialRefs = useRef([]);
  const coreRef = useRef(null);
  const hitRef = useRef(null);
  const rootRefs = useRef([]);
  const petalRefs = useRef([]);
  const feedbackRefs = useRef([]);
  const petalMaterialRefs = useRef([]);
  const edgeMaterialRefs = useRef([]);
  const fibreMaterialRefs = useRef([]);
  const focusMaterialRefs = useRef([]);
  const invalidate = useThree((state) => state.invalidate);
  const petalGeometry = useMemo(() => createPetalGeometry(), []);
  const petalEdgeGeometry = useMemo(
    () => new THREE.EdgesGeometry(petalGeometry, 28),
    [petalGeometry],
  );
  const petalFibreGeometry = useMemo(
    () => createPetalFibreGeometry(),
    [],
  );

  useEffect(
    () => () => {
      petalEdgeGeometry.dispose();
      petalFibreGeometry.dispose();
      petalGeometry.dispose();
    },
    [petalEdgeGeometry, petalFibreGeometry, petalGeometry],
  );

  useFrame((_, rawDelta) => {
    if (!groupRef.current || !layout) {
      return;
    }

    const delta = Math.min(rawDelta, 0.05);
    const runtime = runtimeRef.current;
    const prominence = clamp(
      runtime.cue * 0.38 +
        runtime.lightProximity * 0.4 +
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

    const closedShellVisibility =
      1 - smoothstep(runtime.open, 0.35, 0.88);
    const hubVisibility = smoothstep(runtime.open, 0.38, 0.95);
    if (closedShellRef.current) {
      closedShellRef.current.visible = closedShellVisibility > 0.001;
    }

    ORIGINAL_CLOSED_LOTUS_SHELL.forEach((config, index) => {
      const petal = closedPetalRefs.current[index];
      const material = closedPetalMaterialRefs.current[index];
      const edgeMaterial = closedEdgeMaterialRefs.current[index];
      if (!petal || !material || !edgeMaterial) {
        return;
      }

      const localShellOpen = smoothstep(
        runtime.open,
        config.delay,
        Math.min(1, config.delay + 0.72),
      );
      const targetRotation =
        0.08 + config.openAngle * localShellOpen;
      const targetScale =
        config.scale * (1 + prominence * 0.018);

      petal.rotation.x = damp(
        petal.rotation.x,
        targetRotation,
        8,
        delta,
      );
      petal.position.y = damp(
        petal.position.y,
        (config.scale < 1 ? 0.04 : 0) +
          localShellOpen * 0.025,
        8,
        delta,
      );
      petal.scale.setScalar(
        damp(petal.scale.x, targetScale, 8, delta),
      );

      material.opacity =
        (0.2 +
          prominence * 0.34 +
          runtime.open * 0.24) *
        closedShellVisibility;
      material.emissiveIntensity =
        0.06 +
        prominence * 0.72 +
        runtime.settle * 0.16;
      material.roughness = 0.6 - prominence * 0.16;
      edgeMaterial.opacity =
        (0.04 +
          runtime.intent * 0.78 +
          runtime.cue * 0.16 +
          runtime.open * 0.12) *
        closedShellVisibility;
    });

    const localOpen = smoothstep(runtime.open, 0, 0.82);

    const interactive = phase === DARK_POOL_PHASE.HUB_READY;
    let feedbackMoving = false;

    layout.petals.forEach((config, index) => {
      const root = rootRefs.current[index];
      const petal = petalRefs.current[index];
      const material = petalMaterialRefs.current[index];
      const edgeMaterial = edgeMaterialRefs.current[index];
      const fibreMaterial = fibreMaterialRefs.current[index];
      const focusMaterial = focusMaterialRefs.current[index];
      if (
        !root ||
        !petal ||
        !material ||
        !edgeMaterial ||
        !fibreMaterial ||
        !focusMaterial
      ) {
        return;
      }

      const feedback =
        feedbackRefs.current[index] ??
        (feedbackRefs.current[index] = {
          focus: 0,
          hover: 0,
          press: 0,
          quiet: 0,
          retrieved: 0,
          selected: 0,
        });
      const focused =
        interactive &&
        interactionRef?.current?.focusedId === config.id;
      const hovered =
        interactive &&
        interactionRef?.current?.hoveredId === config.id;
      const pressed =
        interactive &&
        interactionRef?.current?.pressedId === config.id;
      const selected =
        phase === DARK_POOL_PHASE.HUB_TRANSITION_BUSY &&
        selectedId === config.id;
      const quiet =
        phase === DARK_POOL_PHASE.HUB_TRANSITION_BUSY &&
        selectedId !== config.id;

      feedbackMoving =
        dampFeedback(feedback, "hover", hovered ? 1 : 0, 16, delta) ||
        feedbackMoving;
      feedbackMoving =
        dampFeedback(feedback, "focus", focused ? 1 : 0, 18, delta) ||
        feedbackMoving;
      feedbackMoving =
        dampFeedback(feedback, "press", pressed ? 1 : 0, 22, delta) ||
        feedbackMoving;
      feedbackMoving =
        dampFeedback(feedback, "selected", selected ? 1 : 0, 18, delta) ||
        feedbackMoving;
      feedbackMoving =
        dampFeedback(feedback, "quiet", quiet ? 1 : 0, 12, delta) ||
        feedbackMoving;
      feedbackMoving =
        dampFeedback(
          feedback,
          "retrieved",
          retrievedIds?.has(config.id) ? 1 : 0,
          8,
          delta,
        ) || feedbackMoving;

      root.position.x = damp(
        root.position.x,
        THREE.MathUtils.lerp(
          config.closed.position[0],
          config.open.position[0],
          localOpen,
        ),
        8,
        delta,
      );
      root.position.y = damp(
        root.position.y,
        THREE.MathUtils.lerp(
          config.closed.position[1],
          config.open.position[1],
          localOpen,
        ),
        8,
        delta,
      );
      root.position.z = damp(
        root.position.z,
        THREE.MathUtils.lerp(
          config.closed.position[2],
          config.open.position[2],
          localOpen,
        ),
        8,
        delta,
      );

      petal.rotation.x = damp(
        petal.rotation.x,
        THREE.MathUtils.lerp(
          config.closed.rotationX,
          config.open.rotationX,
          localOpen,
        ) +
          feedback.retrieved * 0.035 +
          feedback.focus * 0.012 -
          feedback.press * 0.035 -
          feedback.selected * 0.075,
        8,
        delta,
      );
      petal.position.y = damp(
        petal.position.y,
        localOpen * 0.025 +
          feedback.hover * 0.035 +
          feedback.focus * 0.065 +
          feedback.retrieved * 0.025 -
          feedback.press * 0.02 -
          feedback.selected * 0.035,
        12,
        delta,
      );
      petal.scale.setScalar(
        damp(
          petal.scale.x,
          config.scale *
            (1 +
              prominence * 0.018 +
              feedback.hover * 0.025 +
              feedback.focus * 0.045 -
              feedback.press * 0.035 -
              feedback.selected * 0.055),
          12,
          delta,
        ),
      );

      material.color
        .copy(AVAILABLE_COLOR)
        .lerp(RETRIEVED_COLOR, feedback.retrieved);
      material.opacity =
        clamp(
          0.2 +
            prominence * 0.34 +
            runtime.open * 0.24 +
            feedback.retrieved * 0.16 -
            feedback.quiet * 0.08,
          0,
          1,
        ) * hubVisibility;
      material.emissiveIntensity =
        0.06 +
        prominence * 0.72 +
        runtime.settle * 0.16 +
        feedback.hover * 0.22 +
        feedback.focus * 0.34 +
        feedback.retrieved * 0.42 +
        feedback.selected * 0.28 -
        feedback.quiet * 0.08;
      material.roughness =
        0.6 -
        prominence * 0.16 -
        feedback.focus * 0.08 -
        feedback.retrieved * 0.1;
      edgeMaterial.opacity =
        clamp(
          0.04 +
            runtime.intent * 0.78 +
            runtime.cue * 0.16 +
            runtime.open * 0.12 +
            feedback.hover * 0.24 +
            feedback.focus * 0.34 +
            feedback.retrieved * 0.2 +
            feedback.selected * 0.34,
          0,
          1,
        ) * hubVisibility;
      focusMaterial.opacity =
        clamp(
          feedback.focus * 0.9 + feedback.selected * 0.56,
          0,
          1,
        ) * hubVisibility;
      fibreMaterial.opacity =
        clamp(
          0.025 +
            feedback.hover * 0.28 +
            feedback.focus * 0.56 +
            feedback.retrieved * 0.72 +
            feedback.selected * 0.38 -
            feedback.quiet * 0.02,
          0,
          1,
        ) * hubVisibility;
    });

    if (feedbackMoving) {
      invalidate();
    }

    if (coreRef.current) {
      const safeCenterWarmth = clamp(centerWarmth, 0, 0.35);
      const openCenterScale =
        clamp(layout.centerRadius * 0.68, 0.24, 0.36) / 0.44;
      coreRef.current.material.opacity =
        0.08 + prominence * 0.24 + runtime.open * 0.48;
      coreRef.current.material.emissiveIntensity =
        0.18 +
        prominence * 1.1 +
        runtime.open * 0.72 +
        safeCenterWarmth * 0.35;
      coreRef.current.scale.setScalar(
        THREE.MathUtils.lerp(0.38, openCenterScale, runtime.open),
      );
    }

    if (hitRef.current) {
      hitRef.current.visible = runtime.open < 0.92;
    }
  });

  if (!layout) {
    return null;
  }

  const interactive = phase === DARK_POOL_PHASE.HUB_READY;
  const openingInteractive = phase === DARK_POOL_PHASE.DORMANT;
  const updateInteraction = (field, destinationId) => {
    if (!interactionRef?.current) {
      return;
    }

    interactionRef.current[field] = destinationId;
    invalidate();
  };

  return (
    <group ref={groupRef} position={[0, -0.64, 0]} scale={0.88}>
      <group
        ref={closedShellRef}
        name="lotus-original-closed-shell"
      >
        {ORIGINAL_CLOSED_LOTUS_SHELL.map((config, index) => (
          <group
            key={config.id}
            rotation={[0, config.angle, 0]}
          >
            <mesh
              ref={(node) => {
                closedPetalRefs.current[index] = node;
              }}
              name={`lotus-closed-petal:${config.id}`}
              raycast={NO_RAYCAST}
              rotation={[0.08, 0, 0]}
              scale={config.scale}
            >
              <primitive object={petalGeometry} attach="geometry" />
              <meshStandardMaterial
                ref={(node) => {
                  closedPetalMaterialRefs.current[index] = node;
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
              <lineSegments raycast={NO_RAYCAST}>
                <primitive
                  object={petalEdgeGeometry}
                  attach="geometry"
                />
                <lineBasicMaterial
                  ref={(node) => {
                    closedEdgeMaterialRefs.current[index] = node;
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
      </group>

      {layout.petals.map((config, index) => (
        <group
          key={config.id}
          ref={(node) => {
            rootRefs.current[index] = node;
          }}
          position={config.closed.position}
          rotation={[0, config.angleRadians, 0]}
        >
          <mesh
            ref={(node) => {
              petalRefs.current[index] = node;
            }}
            name={`lotus-petal:${config.id}`}
            raycast={interactive ? PETAL_RAYCAST : NO_RAYCAST}
            rotation={[config.closed.rotationX, 0, 0]}
            scale={config.scale}
            onPointerOver={(event) => {
              if (!interactive) {
                return;
              }
              event.stopPropagation();
              updateInteraction("hoveredId", config.id);
            }}
            onPointerOut={(event) => {
              if (!interactive) {
                return;
              }
              event.stopPropagation();
              if (interactionRef.current.hoveredId === config.id) {
                updateInteraction("hoveredId", null);
              }
              if (interactionRef.current.pressedId === config.id) {
                updateInteraction("pressedId", null);
              }
            }}
            onPointerDown={(event) => {
              if (!interactive || event.button !== 0) {
                return;
              }
              event.stopPropagation();
              updateInteraction("pressedId", config.id);
            }}
            onPointerUp={(event) => {
              if (!interactive) {
                return;
              }
              event.stopPropagation();
              if (interactionRef.current.pressedId === config.id) {
                updateInteraction("pressedId", null);
              }
            }}
            onClick={(event) => {
              if (!interactive || event.button !== 0) {
                return;
              }
              event.stopPropagation();
              onDestinationActivate(config.id);
            }}
          >
            <primitive object={petalGeometry} attach="geometry" />
            <meshStandardMaterial
              ref={(node) => {
                petalMaterialRefs.current[index] = node;
              }}
              color="#82b9ad"
              emissive="#6ac6bb"
              emissiveIntensity={0.06}
              transparent
              opacity={0}
              roughness={0.6}
              metalness={0.04}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
            <lineSegments raycast={NO_RAYCAST}>
              <primitive object={petalEdgeGeometry} attach="geometry" />
              <lineBasicMaterial
                ref={(node) => {
                  edgeMaterialRefs.current[index] = node;
                }}
                color="#e8efe9"
                transparent
                opacity={0}
                depthWrite={false}
              />
            </lineSegments>
            <lineSegments
              raycast={NO_RAYCAST}
              scale={[1.025, 1.01, 1.025]}
            >
              <primitive object={petalEdgeGeometry} attach="geometry" />
              <lineBasicMaterial
                ref={(node) => {
                  focusMaterialRefs.current[index] = node;
                }}
                color="#e4ff6f"
                transparent
                opacity={0}
                depthWrite={false}
              />
            </lineSegments>
            <lineSegments raycast={NO_RAYCAST}>
              <primitive object={petalFibreGeometry} attach="geometry" />
              <lineBasicMaterial
                ref={(node) => {
                  fibreMaterialRefs.current[index] = node;
                }}
                color="#effffb"
                transparent
                opacity={0}
                depthWrite={false}
              />
            </lineSegments>
          </mesh>
        </group>
      ))}

      <mesh
        ref={coreRef}
        name="lotus-center"
        position={[0, 0.18, 0]}
        raycast={NO_RAYCAST}
        scale={0.38}
      >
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
        name="lotus-opening-hit-area"
        position={[0, 0.72, 0]}
        raycast={openingInteractive ? PETAL_RAYCAST : NO_RAYCAST}
        scale={[1.05, 1.4, 1.05]}
        onPointerOver={(event) => {
          if (!openingInteractive) {
            return;
          }
          event.stopPropagation();
          onHoverChange(true);
        }}
        onPointerOut={(event) => {
          if (!openingInteractive) {
            return;
          }
          event.stopPropagation();
          onHoverChange(false);
        }}
        onClick={(event) => {
          if (!openingInteractive || event.button !== 0) {
            return;
          }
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

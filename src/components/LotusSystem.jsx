import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DARK_POOL_PHASE } from "../darkPoolRuntime.js";
import { LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS } from "../lotusDocumentAssembly.js";
import {
  LOTUS_PETAL_DISSOLVE_COMPLETE,
  configureLotusPetalDissolveMaterial,
  createLotusPetalParticleGeometry,
  createLotusPetalParticleMaterial,
  disposeLotusPetalParticles,
  setLotusPetalParticleCapture,
  setLotusPetalDissolveProgress,
} from "../lotusPetalParticles.js";
import { createLotusPetalEscapeBasis } from "../lotusPetalTransition.js";
import lotusPetalModelsUrl from "../../lotus_petals.web.glb?url";

const clamp = THREE.MathUtils.clamp;
const damp = THREE.MathUtils.damp;
const smoothstep = THREE.MathUtils.smoothstep;
const AVAILABLE_COLOR = new THREE.Color("#fff7f9");
const RETRIEVED_COLOR = new THREE.Color("#e7f4ef");
const NO_RAYCAST = () => null;
const PETAL_RAYCAST = THREE.Mesh.prototype.raycast;
const PETAL_MODEL_NODE_NAME = "lotus_model";
const BUD_PETAL_MODEL_NODE_NAME = "lotus_bud_model";
const PETAL_MODEL_MATERIAL_NAME = "Material.001";
const PETAL_TARGET_LENGTH = 1.72;
const CLOSED_DESTINATION_SCALE = 0.92;
const CLOSED_PETAL_WIDTH_SCALE = 1.32;
const CLOSED_PETAL_DEPTH_SCALE = 0.45;
const CLOSED_PETAL_ROTATION = -0.12;

const ORIGINAL_CLOSED_LOTUS_SHELL = Object.freeze([
  ...Array.from({ length: 5 }, (_, index) => ({
    id: `outer-${index}`,
    angle: ((index + 1 / 3) / 5) * Math.PI * 2,
    scale: 0.94,
    openAngle: 0.98,
    delay: index * 0.035,
    color: "#fffdfd",
  })),
  ...Array.from({ length: 5 }, (_, index) => ({
    id: `inner-${index}`,
    angle: ((index + 2 / 3) / 5) * Math.PI * 2,
    scale: 0.7,
    openAngle: 0.72,
    delay: 0.12 + index * 0.028,
    color: "#fff8fb",
  })),
]);

function createModelPetalGeometry(
  sourceMesh,
  { geometryName, nodeName, rotationX = 0 },
) {
  if (!sourceMesh?.isMesh || !sourceMesh.geometry?.isBufferGeometry) {
    throw new Error(
      `Lotus petal model is missing mesh "${nodeName}".`,
    );
  }

  sourceMesh.updateWorldMatrix(true, false);
  const geometry = sourceMesh.geometry.clone();
  geometry.applyMatrix4(sourceMesh.matrixWorld);
  if (rotationX !== 0) {
    geometry.applyMatrix4(
      new THREE.Matrix4().makeRotationX(rotationX),
    );
  }
  geometry.computeBoundingBox();

  const modelSize = geometry.boundingBox.getSize(new THREE.Vector3());
  if (!Number.isFinite(modelSize.y) || modelSize.y <= 0) {
    geometry.dispose();
    throw new Error("Lotus petal model has an invalid length.");
  }

  const modelScale = PETAL_TARGET_LENGTH / modelSize.y;
  geometry.scale(modelScale, modelScale, modelScale);
  geometry.computeBoundingBox();
  geometry.translate(0, -geometry.boundingBox.min.y, 0);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.name = geometryName;
  return geometry;
}

useLoader.preload(GLTFLoader, lotusPetalModelsUrl);

function dampFeedback(feedback, key, target, smoothing, delta) {
  feedback[key] = damp(feedback[key], target, smoothing, delta);
  return Math.abs(feedback[key] - target) > 0.001;
}

export default function LotusSystem({
  centerWarmth = 0,
  documentAssemblyRef,
  interactionRef,
  layout,
  onActivate,
  onDestinationActivate,
  onHoverChange,
  phase,
  retrievedIds,
  runtimeRef,
  sceneRetired,
  selectedId,
  transitionCaptureRef,
  transitionRef,
}) {
  const groupRef = useRef(null);
  const retirableRef = useRef(null);
  const closedShellRef = useRef(null);
  const closedPetalRefs = useRef([]);
  const closedPetalMaterialRefs = useRef([]);
  const coreRef = useRef(null);
  const hitRef = useRef(null);
  const rootRefs = useRef([]);
  const petalRefs = useRef([]);
  const feedbackRefs = useRef([]);
  const petalMaterialRefs = useRef([]);
  const focusMaterialRefs = useRef([]);
  const particleRootRef = useRef(null);
  const captureScratchRef = useRef({
    lotusWorldInverse: new THREE.Matrix4(),
    petalToLotus: new THREE.Matrix4(),
    centerWorld: new THREE.Vector3(),
    centerLotus: new THREE.Vector3(),
    cameraRight: new THREE.Vector3(),
    cameraUp: new THREE.Vector3(),
    cameraDepth: new THREE.Vector3(),
  });
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const size = useThree((state) => state.size);
  const petalModels = useLoader(GLTFLoader, lotusPetalModelsUrl);
  const petalModelNode = petalModels.nodes[PETAL_MODEL_NODE_NAME];
  const petalSourceMaterial =
    petalModels.materials[PETAL_MODEL_MATERIAL_NAME] ??
    petalModelNode?.material;
  const petalTexture = petalSourceMaterial?.map ?? null;
  const budPetalModelNode =
    petalModels.nodes[BUD_PETAL_MODEL_NODE_NAME];
  const petalGeometry = useMemo(
    () =>
      createModelPetalGeometry(petalModelNode, {
        geometryName: "lotus-destination-petal-geometry",
        nodeName: PETAL_MODEL_NODE_NAME,
      }),
    [petalModelNode],
  );
  const budPetalGeometry = useMemo(
    () =>
      createModelPetalGeometry(budPetalModelNode, {
        geometryName: "lotus-bud-petal-geometry",
        nodeName: BUD_PETAL_MODEL_NODE_NAME,
      }),
    [budPetalModelNode],
  );
  const particleGeometry = useMemo(
    () => createLotusPetalParticleGeometry(petalGeometry),
    [petalGeometry],
  );
  const particleMaterial = useMemo(
    () => createLotusPetalParticleMaterial(petalTexture),
    [petalTexture],
  );

  useEffect(() => {
    const safeWidth = Math.max(size.width, 1);
    const safeHeight = Math.max(size.height, 1);
    const pageWidth = Math.max(
      1,
      Math.min(
        LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.readerMaximumWidth,
        (safeHeight -
          LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS
            .readerVerticalClearance *
            2) *
          LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.pageAspect,
        safeWidth - 96,
      ),
    );
    const pageHeight =
      pageWidth /
      LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.pageAspect;
    particleMaterial.uniforms.uDocumentAspect.value =
      safeWidth / safeHeight;
    particleMaterial.uniforms.uDocumentPageHalfSize.value.set(
      pageWidth / safeWidth,
      pageHeight / safeHeight,
    );
    invalidate();
  }, [
    invalidate,
    particleMaterial,
    size.height,
    size.width,
  ]);

  useEffect(() => {
    if (
      !transitionCaptureRef ||
      typeof transitionCaptureRef !== "object"
    ) {
      return undefined;
    }

    const captureSelectedPetal = (destinationId) => {
      const destinationIndex = layout?.petals.findIndex(
        (petal) => petal.id === destinationId,
      );
      const lotusRoot = groupRef.current;
      const selectedPetal =
        destinationIndex >= 0
          ? petalRefs.current[destinationIndex]
          : null;
      const lotusCenter = coreRef.current;

      if (!lotusRoot || !selectedPetal || !lotusCenter) {
        return null;
      }

      lotusRoot.updateWorldMatrix(true, true);
      camera.updateWorldMatrix(true, false);
      const scratch = captureScratchRef.current;
      scratch.lotusWorldInverse
        .copy(lotusRoot.matrixWorld)
        .invert();
      scratch.petalToLotus.multiplyMatrices(
        scratch.lotusWorldInverse,
        selectedPetal.matrixWorld,
      );
      lotusCenter.getWorldPosition(scratch.centerWorld);
      scratch.centerLotus
        .copy(scratch.centerWorld)
        .applyMatrix4(scratch.lotusWorldInverse);
      scratch.cameraRight
        .setFromMatrixColumn(camera.matrixWorld, 0)
        .transformDirection(scratch.lotusWorldInverse);
      scratch.cameraUp
        .setFromMatrixColumn(camera.matrixWorld, 1)
        .transformDirection(scratch.lotusWorldInverse);
      scratch.cameraDepth
        .setFromMatrixColumn(camera.matrixWorld, 2)
        .transformDirection(scratch.lotusWorldInverse);
      const petalToLotusMatrix =
        scratch.petalToLotus.toArray();
      const lotusCenterPosition =
        scratch.centerLotus.toArray();
      const escapeBasis = createLotusPetalEscapeBasis({
        cameraRight: scratch.cameraRight.toArray(),
        cameraUp: scratch.cameraUp.toArray(),
        cameraDepth: scratch.cameraDepth.toArray(),
        petalToLotusMatrix,
        lotusPlaneNormal: [0, 1, 0],
        lotusCenter: lotusCenterPosition,
      });

      return {
        destinationId,
        petalToLotusMatrix,
        lotusCenter: lotusCenterPosition,
        escapeBasis,
      };
    };

    transitionCaptureRef.current = captureSelectedPetal;
    return () => {
      if (
        transitionCaptureRef.current === captureSelectedPetal
      ) {
        transitionCaptureRef.current = null;
      }
    };
  }, [camera, layout, transitionCaptureRef]);

  useEffect(() => {
    const transitionState = transitionRef?.current?.state;
    if (
      !selectedId ||
      transitionState?.selectionSnapshot.destinationId !==
        selectedId
    ) {
      return;
    }

    setLotusPetalParticleCapture(
      particleMaterial,
      transitionState.sourceCapture,
    );
    invalidate();
  }, [
    invalidate,
    particleMaterial,
    selectedId,
    transitionRef,
  ]);

  useEffect(
    () => () => {
      disposeLotusPetalParticles(
        particleGeometry,
        particleMaterial,
      );
      budPetalGeometry.dispose();
      petalGeometry.dispose();
    },
    [
      budPetalGeometry,
      petalGeometry,
      particleGeometry,
      particleMaterial,
    ],
  );

  useFrame((_, rawDelta) => {
    const assemblyOwner =
      documentAssemblyRef?.current ??
      transitionRef?.current?.state?.documentAssembly
        ?? null;
    const documentAssemblyProgress =
      assemblyOwner?.documentAssemblyProgress ?? 0;
    const finishProgress =
      transitionRef?.current?.state?.progress
        ?.petalFinishProgress ?? 0;
    const handoffProgress =
      assemblyOwner?.handoffProgress ?? 0;
    const looseOpacity = assemblyOwner?.looseOpacity ?? 0;
    const assemblyEnabled =
      sceneRetired &&
      Boolean(selectedId) &&
      finishProgress >= 1 &&
      assemblyOwner !== null;
    const assemblyActive =
      assemblyEnabled &&
      handoffProgress < 0.999 &&
      (looseOpacity > 0.004 ||
        documentAssemblyProgress > 0.00001);
    const cursor = assemblyOwner?.cursor ?? [0, 0];
    const cohortProgress =
      assemblyOwner?.cohortProgress ?? [0, 0, 0];
    const cohortAxis = assemblyOwner?.cohortAxis ?? [0, 0, 0];
    const cohortDirection =
      assemblyOwner?.cohortDirection ?? [1, 1, 1];
    const uniforms = particleMaterial.uniforms;
    uniforms.uDocumentAssemblyEnabled.value =
      assemblyEnabled ? 1 : 0;
    uniforms.uDocumentCursor.value.set(cursor[0], cursor[1]);
    uniforms.uDocumentCursorInside.value =
      assemblyOwner?.cursorInsideActivation ? 1 : 0;
    uniforms.uDocumentStreamTime.value =
      assemblyOwner?.streamTime ?? 0;
    uniforms.uDocumentLooseOpacity.value = looseOpacity;
    uniforms.uDocumentCohortProgress.value.set(
      cohortProgress[0],
      cohortProgress[1],
      cohortProgress[2],
    );
    uniforms.uDocumentCohortAxis.value.set(
      cohortAxis[0],
      cohortAxis[1],
      cohortAxis[2],
    );
    uniforms.uDocumentCohortDirection.value.set(
      cohortDirection[0],
      cohortDirection[1],
      cohortDirection[2],
    );
    uniforms.uDocumentHandoffProgress.value = handoffProgress;

    if (sceneRetired) {
      if (retirableRef.current) {
        retirableRef.current.visible = false;
      }
      if (particleRootRef.current) {
        particleRootRef.current.visible = assemblyActive;
      }
      if (assemblyActive) {
        uniforms.uDissolveProgress.value =
          LOTUS_PETAL_DISSOLVE_COMPLETE;
        uniforms.uEscapeProgress.value = 1;
      }
      return;
    }

    if (retirableRef.current) {
      retirableRef.current.visible = true;
    }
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

    const hubVisibility = smoothstep(runtime.open, 0.38, 0.95);

    ORIGINAL_CLOSED_LOTUS_SHELL.forEach((config, index) => {
      const petal = closedPetalRefs.current[index];
      const material = closedPetalMaterialRefs.current[index];
      if (!petal || !material) {
        return;
      }

      const localShellOpen = smoothstep(
        runtime.open,
        config.delay,
        Math.min(1, config.delay + 0.72),
      );
      const targetRotation = THREE.MathUtils.lerp(
        CLOSED_PETAL_ROTATION,
        0.08 + config.openAngle,
        localShellOpen,
      );
      const targetScale =
        config.scale * (1 + prominence * 0.018);
      const targetWidthScale = THREE.MathUtils.lerp(
        CLOSED_PETAL_WIDTH_SCALE,
        1,
        localShellOpen,
      );
      const targetDepthScale = THREE.MathUtils.lerp(
        CLOSED_PETAL_DEPTH_SCALE,
        1,
        localShellOpen,
      );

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
      petal.scale.set(
        damp(
          petal.scale.x,
          targetScale * targetWidthScale,
          8,
          delta,
        ),
        damp(petal.scale.y, targetScale, 8, delta),
        damp(
          petal.scale.z,
          targetScale * targetDepthScale,
          8,
          delta,
        ),
      );

      material.emissiveIntensity =
        0.06 +
        prominence * 0.72 +
        runtime.settle * 0.16;
      material.roughness = 0.6 - prominence * 0.16;
    });

    const localOpen = smoothstep(runtime.open, 0, 0.82);
    const transitionProgress =
      transitionRef?.current?.state?.progress;
    const petalDissolveProgress =
      phase === DARK_POOL_PHASE.HUB_TRANSITION_BUSY
        ? transitionProgress
          ? clamp(
              transitionProgress.petalDissolveProgress ?? 0,
              0,
              1,
            ) * LOTUS_PETAL_DISSOLVE_COMPLETE
          : Math.max(runtime.petalDissolveProgress ?? 0, 0)
        : 0;
    const petalReturnOpacity =
      phase === DARK_POOL_PHASE.HUB_TRANSITION_BUSY
        ? clamp(runtime.petalReturnOpacity ?? 1, 0, 1)
        : 1;

    const interactive = phase === DARK_POOL_PHASE.HUB_READY;
    let feedbackMoving = false;
    let selectedPetal = null;
    let selectedPetalMaterial = null;

    layout.petals.forEach((config, index) => {
      const root = rootRefs.current[index];
      const petal = petalRefs.current[index];
      const material = petalMaterialRefs.current[index];
      const focusMaterial = focusMaterialRefs.current[index];
      if (!root || !petal || !material || !focusMaterial) {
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

      petal.visible = true;
      if (selected) {
        selectedPetal = petal;
        selectedPetalMaterial = material;
      }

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

      if (!selected) {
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
            CLOSED_PETAL_ROTATION,
            config.open.rotationX,
            localOpen,
          ) +
            feedback.retrieved * 0.035 +
            feedback.focus * 0.012 -
            feedback.press * 0.035,
          8,
          delta,
        );
        petal.position.y = damp(
          petal.position.y,
          localOpen * 0.025 +
            feedback.hover * 0.035 +
            feedback.focus * 0.065 +
            feedback.retrieved * 0.025 -
            feedback.press * 0.02,
          12,
          delta,
        );
        petal.position.z = damp(
          petal.position.z,
          0,
          12,
          delta,
        );
        const targetPetalScale =
          config.scale *
          THREE.MathUtils.lerp(
            CLOSED_DESTINATION_SCALE,
            1,
            localOpen,
          ) *
          (1 +
            prominence * 0.018 +
            feedback.hover * 0.025 +
            feedback.focus * 0.045 -
            feedback.press * 0.035);
        const targetPetalWidthScale = THREE.MathUtils.lerp(
          CLOSED_PETAL_WIDTH_SCALE,
          1,
          localOpen,
        );
        const targetPetalDepthScale = THREE.MathUtils.lerp(
          CLOSED_PETAL_DEPTH_SCALE,
          1,
          localOpen,
        );
        petal.scale.set(
          damp(
            petal.scale.x,
            targetPetalScale * targetPetalWidthScale,
            12,
            delta,
          ),
          damp(petal.scale.y, targetPetalScale, 12, delta),
          damp(
            petal.scale.z,
            targetPetalScale * targetPetalDepthScale,
            12,
            delta,
          ),
        );
      }

      material.color
        .copy(AVAILABLE_COLOR)
        .lerp(RETRIEVED_COLOR, feedback.retrieved);
      material.emissiveIntensity =
        0.06 +
        prominence * 0.72 +
        runtime.settle * 0.16 +
        feedback.hover * 0.42 +
        feedback.focus * 0.55 +
        feedback.retrieved * 0.42 +
        feedback.selected * 0.28 -
        feedback.quiet * 0.08;
      material.roughness =
        0.6 -
        prominence * 0.16 -
        feedback.focus * 0.08 -
        feedback.retrieved * 0.1;
      setLotusPetalDissolveProgress(
        material,
        selected ? petalDissolveProgress : 0,
      );
      setLotusPetalDissolveProgress(
        focusMaterial,
        selected ? petalDissolveProgress : 0,
      );
      material.opacity = selected ? petalReturnOpacity : 1;
      material.depthWrite =
        !selected || petalReturnOpacity >= 0.999;
      focusMaterial.opacity =
        clamp(
          feedback.focus * 0.9 + feedback.selected * 0.56,
          0,
          1,
        ) *
        hubVisibility *
        (selected ? petalReturnOpacity : 1);
    });

    const particleRoot = particleRootRef.current;
    const particlesActive =
      petalDissolveProgress > 0.0001 &&
      selectedPetal !== null &&
      particleRoot !== null;

    if (particleRoot && selectedPetal && selectedPetalMaterial) {
      particleRoot.visible = particlesActive;

      particleMaterial.uniforms.uColor.value.copy(
        selectedPetalMaterial.color,
      );
      particleMaterial.uniforms.uEmissive.value =
        selectedPetalMaterial.emissiveIntensity;
      particleMaterial.uniforms.uDissolveProgress.value =
        petalDissolveProgress;
      particleMaterial.uniforms.uEscapeProgress.value =
        transitionProgress?.petalEscapeProgress ?? 0;
    } else if (particleRoot) {
      particleRoot.visible = false;
      particleMaterial.uniforms.uDissolveProgress.value = 0;
      particleMaterial.uniforms.uEscapeProgress.value = 0;
    }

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
  const blockDecorativePointer = (event) => {
    if (!interactive) {
      return;
    }

    event.stopPropagation();
    const interaction = interactionRef?.current;
    if (
      interaction &&
      (interaction.hoveredId !== null ||
        interaction.pressedId !== null)
    ) {
      interaction.hoveredId = null;
      interaction.pressedId = null;
      invalidate();
    }
  };

  return (
    <group ref={groupRef} position={[0, -0.64, 0]} scale={0.88}>
      <group ref={retirableRef} visible={!sceneRetired}>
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
                raycast={
                  interactive ? PETAL_RAYCAST : NO_RAYCAST
                }
                rotation={[CLOSED_PETAL_ROTATION, 0, 0]}
                scale={[
                  config.scale * CLOSED_PETAL_WIDTH_SCALE,
                  config.scale,
                  config.scale * CLOSED_PETAL_DEPTH_SCALE,
                ]}
                onPointerOver={blockDecorativePointer}
                onPointerMove={blockDecorativePointer}
                onPointerDown={blockDecorativePointer}
                onPointerUp={blockDecorativePointer}
                onClick={blockDecorativePointer}
              >
                <primitive
                  object={budPetalGeometry}
                  attach="geometry"
                />
                <meshStandardMaterial
                  ref={(node) => {
                    closedPetalMaterialRefs.current[index] = node;
                  }}
                  color={config.color}
                  map={petalTexture}
                  emissive="#fff0f4"
                  emissiveMap={petalTexture}
                  emissiveIntensity={0.06}
                  roughness={0.6}
                  metalness={0}
                  side={THREE.DoubleSide}
                />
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
            rotation={[CLOSED_PETAL_ROTATION, 0, 0]}
            scale={[
              config.scale *
                CLOSED_DESTINATION_SCALE *
                CLOSED_PETAL_WIDTH_SCALE,
              config.scale * CLOSED_DESTINATION_SCALE,
              config.scale *
                CLOSED_DESTINATION_SCALE *
                CLOSED_PETAL_DEPTH_SCALE,
            ]}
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
                if (node) {
                  configureLotusPetalDissolveMaterial(
                    node,
                    petalGeometry.boundingBox,
                  );
                }
              }}
              color="#fff7f9"
              map={petalTexture}
              emissive="#fff0f4"
              emissiveMap={petalTexture}
              emissiveIntensity={0.06}
              roughness={0.6}
              metalness={0}
              side={THREE.DoubleSide}
              transparent
            />
            <mesh
              raycast={NO_RAYCAST}
              renderOrder={-1}
              scale={[1.025, 1.012, 1.025]}
            >
              <primitive object={petalGeometry} attach="geometry" />
              <meshBasicMaterial
                ref={(node) => {
                  focusMaterialRefs.current[index] = node;
                  if (node) {
                    configureLotusPetalDissolveMaterial(
                      node,
                      petalGeometry.boundingBox,
                    );
                  }
                }}
                color="#e4ff6f"
                side={THREE.BackSide}
                transparent
                opacity={0}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          </mesh>
        </group>
        ))}
      </group>

      {selectedId ? (
        <group
          ref={particleRootRef}
          name={`lotus-petal-particles:${selectedId}`}
          visible={false}
          dispose={null}
        >
          <mesh
            name={`lotus-petal-particle-cloud:${selectedId}`}
            geometry={particleGeometry}
            material={particleMaterial}
            raycast={NO_RAYCAST}
            frustumCulled={false}
          />
        </group>
      ) : null}

      <mesh
        ref={coreRef}
        name="lotus-center"
        visible={!sceneRetired}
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
        visible={!sceneRetired}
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

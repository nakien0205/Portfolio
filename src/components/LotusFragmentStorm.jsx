import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS } from "../lotusDocumentAssembly.js";
import {
  LOTUS_FRAGMENT_STORM_LAYER_ORDER,
  getLotusFragmentStormLayerConfig,
  isLotusFragmentStormLayerCleared,
} from "../lotusPetalTransition.js";
import {
  createLotusFragmentStormResources,
  disposeLotusFragmentStormResources,
} from "../lotusFragmentStorm.js";

const NO_RAYCAST = () => null;

export default function LotusFragmentStorm({
  documentAssemblyRef,
  runtimeRef,
  sceneRetired,
  selectedId,
  transitionRef,
}) {
  const groupRef = useRef(null);
  const meshRefs = useRef({});
  const layerVisibilityRef = useRef({
    far: true,
    middle: true,
    foreground: true,
  });
  const runtimeStateRef = useRef({
    layerVisibility: {
      far: false,
      middle: false,
      foreground: false,
    },
    visibleLayerCount: 0,
    visibleDrawCount: 0,
    visibleInstanceCount: 0,
    culledLayerCount: 0,
    dormantLayerCount: 0,
    dormantDrawCount: 4,
    documentAssemblyProgress: 0,
    transientStreamsDormant: true,
    drawVisibility: {
      selected: false,
      far: false,
      middle: false,
      foreground: false,
    },
  });
  const sceneRetiredRef = useRef(sceneRetired === true);
  const invalidate = useThree((state) => state.invalidate);
  const size = useThree((state) => state.size);
  const resources = useMemo(
    () => createLotusFragmentStormResources(),
    [],
  );

  sceneRetiredRef.current = sceneRetired === true;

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
    resources.material.uniforms.uStormAspect.value =
      safeWidth / safeHeight;
    resources.material.uniforms.uDocumentPageHalfSize.value.set(
      pageWidth / safeWidth,
      pageHeight / safeHeight,
    );
    invalidate();
  }, [invalidate, resources.material, size.height, size.width]);

  useEffect(() => {
    if (!runtimeRef || typeof runtimeRef !== "object") {
      return undefined;
    }

    const controller = Object.freeze({
      getState() {
        return Object.freeze({
          instanceCounts: resources.budget.layerCounts,
          layerVisibility: Object.freeze({
            ...runtimeStateRef.current.layerVisibility,
          }),
          sceneRetired: sceneRetiredRef.current,
          visibleLayerCount:
            runtimeStateRef.current.visibleLayerCount,
          visibleDrawCount:
            runtimeStateRef.current.visibleDrawCount,
          visibleInstanceCount:
            runtimeStateRef.current.visibleInstanceCount,
          culledLayerCount:
            runtimeStateRef.current.culledLayerCount,
          dormantLayerCount:
            runtimeStateRef.current.dormantLayerCount,
          dormantDrawCount:
            runtimeStateRef.current.dormantDrawCount,
          documentAssemblyProgress:
            runtimeStateRef.current.documentAssemblyProgress,
          transientStreamsDormant:
            runtimeStateRef.current.transientStreamsDormant,
          drawCounts: Object.freeze({
            selected:
              resources.budget.selectedLeadCount,
            ...resources.budget.layerCounts,
          }),
          drawVisibility: Object.freeze({
            ...runtimeStateRef.current.drawVisibility,
          }),
        });
      },
      setLayerVisibility(requestedVisibility = {}) {
        LOTUS_FRAGMENT_STORM_LAYER_ORDER.forEach((layer) => {
          if (typeof requestedVisibility[layer] !== "boolean") {
            return;
          }
          layerVisibilityRef.current[layer] =
            requestedVisibility[layer];
        });
        invalidate();
        return Object.freeze({
          ...layerVisibilityRef.current,
        });
      },
    });

    runtimeRef.current = controller;
    return () => {
      if (runtimeRef.current === controller) {
        runtimeRef.current = null;
      }
    };
  }, [invalidate, resources.budget.layerCounts, runtimeRef]);

  useEffect(
    () => () => disposeLotusFragmentStormResources(resources),
    [resources],
  );

  useFrame(() => {
    const stormProgress =
      transitionRef?.current?.state?.progress
        ?.petalFloodProgress ?? 0;
    const finishProgress =
      transitionRef?.current?.state?.progress
        ?.petalFinishProgress ?? 0;
    const assemblyOwner =
      documentAssemblyRef?.current ??
      transitionRef?.current?.state?.documentAssembly
        ?? null;
    const documentAssemblyProgress =
      assemblyOwner?.documentAssemblyProgress ?? 0;
    const cohortProgress =
      assemblyOwner?.cohortProgress ?? [0, 0, 0];
    const cohortAxis = assemblyOwner?.cohortAxis ?? [0, 0, 0];
    const cohortDirection =
      assemblyOwner?.cohortDirection ?? [1, 1, 1];
    const cursor = assemblyOwner?.cursor ?? [0, 0];
    const assemblyEnabled =
      sceneRetired &&
      Boolean(selectedId) &&
      finishProgress >= 1 &&
      assemblyOwner !== null;
    const handoffProgress =
      assemblyOwner?.handoffProgress ?? 0;
    const looseOpacity = assemblyOwner?.looseOpacity ?? 0;
    resources.material.uniforms.uStormProgress.value =
      stormProgress;
    resources.material.uniforms.uClearingProgress.value =
      finishProgress;
    const uniforms = resources.material.uniforms;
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

    const stormActive =
      Boolean(selectedId) && stormProgress > 0.00001;
    const assemblyActive =
      assemblyEnabled &&
      handoffProgress < 0.999 &&
      (looseOpacity > 0.004 ||
        documentAssemblyProgress > 0.00001);
    let visibleLayerCount = 0;
    let visibleInstanceCount = 0;
    let culledLayerCount = 0;

    for (const layer of LOTUS_FRAGMENT_STORM_LAYER_ORDER) {
      const culled = isLotusFragmentStormLayerCleared(
        layer,
        finishProgress,
      );
      const assemblyLayerVisible = assemblyActive;
      const visible =
        assemblyLayerVisible ||
        (layerVisibilityRef.current[layer] && stormActive && !culled);
      if (meshRefs.current[layer]) {
        meshRefs.current[layer].visible = visible;
      }
      runtimeStateRef.current.layerVisibility[layer] = visible;
      runtimeStateRef.current.drawVisibility[layer] = visible;
      if (culled && !assemblyLayerVisible) {
        culledLayerCount += 1;
      }
      if (visible) {
        visibleLayerCount += 1;
        visibleInstanceCount +=
          resources.budget.layerCounts[layer];
      }
    }

    runtimeStateRef.current.visibleLayerCount =
      visibleLayerCount;
    runtimeStateRef.current.visibleDrawCount =
      visibleLayerCount + (assemblyActive ? 1 : 0);
    if (assemblyActive) {
      visibleInstanceCount +=
        resources.budget.selectedLeadCount;
    }
    runtimeStateRef.current.visibleInstanceCount =
      visibleInstanceCount;
    runtimeStateRef.current.culledLayerCount =
      culledLayerCount;
    runtimeStateRef.current.dormantLayerCount =
      LOTUS_FRAGMENT_STORM_LAYER_ORDER.length -
      visibleLayerCount;
    runtimeStateRef.current.dormantDrawCount =
      4 - runtimeStateRef.current.visibleDrawCount;
    runtimeStateRef.current.documentAssemblyProgress =
      documentAssemblyProgress;
    runtimeStateRef.current.transientStreamsDormant =
      assemblyOwner?.transientStreamsDormant ?? true;
    runtimeStateRef.current.drawVisibility.selected =
      assemblyActive;

    if (groupRef.current) {
      groupRef.current.visible = visibleLayerCount > 0;
    }
  });

  return (
    <group
      ref={groupRef}
      name="lotus-fragment-storm"
      visible={false}
      dispose={null}
    >
      {LOTUS_FRAGMENT_STORM_LAYER_ORDER.map((layer) => (
        <mesh
          key={layer}
          ref={(node) => {
            meshRefs.current[layer] = node;
          }}
          name={`lotus-fragment-storm:${layer}`}
          geometry={resources.layerGeometries[layer]}
          material={resources.material}
          renderOrder={
            getLotusFragmentStormLayerConfig(layer).renderOrder
          }
          raycast={NO_RAYCAST}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}

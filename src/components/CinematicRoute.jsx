import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { DARK_POOL_PHASE } from "../darkPoolRuntime.js";
import {
  createLotusDestinationModel,
  createLotusHubLayout,
  createLotusHubReturnResult,
  createLotusHubSelectionSnapshot,
  createLotusHubSpatialNeighbors,
  normalizeLotusHubRetrievedIds,
} from "../lotusHubRuntime.js";
import {
  LOTUS_CHAPTER_REFS,
  LOTUS_DESTINATIONS,
} from "../data/lotusDestinations.js";
import {
  LOTUS_DOCUMENT_ASSEMBLY_PHASE,
  createLotusArtifactLockBudget,
  createLotusArtifactLockIdentityChecksum,
} from "../lotusDocumentAssembly.js";
import {
  LOTUS_PETAL_TRANSITION_DEFAULTS,
  LOTUS_PETAL_TRANSITION_PHASES,
  advanceLotusPetalDisassemblyProgress,
  canRetireLotusSceneForFragmentStorm,
  captureLotusPetalTransition,
  cleanupLotusPetalTransitionState,
  createLotusFragmentStormClearingState,
} from "../lotusPetalTransition.js";
import LotusHubControls from "./LotusHubControls.jsx";
import LotusDocumentAssembly from "./LotusDocumentAssembly.jsx";
import "../cinematic.css";

const DarkPoolScene = lazy(() => import("./DarkPoolScene.jsx"));

gsap.registerPlugin(useGSAP);

export { DARK_POOL_PHASE };

export function createDarkPoolMotionState() {
  return {
    phase: DARK_POOL_PHASE.DORMANT,
    pointerX: 0,
    pointerY: 0,
    pointerActive: 0,
    pointerEventSequence: 0,
    pointerEventTime: 0,
    waterResetSequence: 0,
    hover: 0,
    focus: 0,
    cue: 0,
    recognition: 0,
    pressure: 0,
    rise: 0,
    cameraTopDown: 0,
    open: 0,
    settle: 0,
    petalDissolveProgress: 0,
    petalReturnOpacity: 1,
  };
}

export function canActivateDarkPool(
  phase,
  sceneReady,
  hubAvailable = true,
) {
  return (
    phase === DARK_POOL_PHASE.DORMANT &&
    sceneReady === true &&
    hubAvailable === true
  );
}

export function canActivateLotusHubDestination(
  phase,
  activeSelectionSnapshot,
) {
  return (
    phase === DARK_POOL_PHASE.HUB_READY &&
    activeSelectionSnapshot === null
  );
}

function isPlainNavigation(event) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export default function CinematicRoute({
  hubControllerRef = null,
  hubPreview = null,
  onExitToEvidence = () => {},
  onRouteFailure = () => {},
}) {
  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const boundsRef = useRef(null);
  const invalidateRef = useRef(null);
  const motionRef = useRef(createDarkPoolMotionState());
  const cueTimelineRef = useRef(null);
  const openingTimelineRef = useRef(null);
  const petalTransitionTimelineRef = useRef(null);
  const activePetalTransitionRef = useRef(null);
  const stormRuntimeRef = useRef(null);
  const documentAssemblyRef = useRef(null);
  const documentAssemblyRuntimeRef = useRef(null);
  const transitionCaptureRef = useRef(null);
  const transitionSequenceRef = useRef(0);
  const visibilityPlaybackRef = useRef({
    cue: false,
    opening: false,
    petal: false,
  });
  const focusHubOnReadyRef = useRef(false);
  const hubInteractionRef = useRef({
    focusedId: null,
    hoveredId: null,
    pressedId: null,
  });
  const publicationFailureReportedRef = useRef(false);
  const mountedRef = useRef(false);
  const hubRuntime = useMemo(() => {
    const model = createLotusDestinationModel(
      hubPreview?.destinations ?? LOTUS_DESTINATIONS,
      hubPreview?.approvedChapterRefs ?? LOTUS_CHAPTER_REFS,
    );
    const layout = model.ok
      ? createLotusHubLayout(model.destinations)
      : null;

    return Object.freeze({
      model,
      layout,
      neighbors: layout
        ? createLotusHubSpatialNeighbors(layout)
        : null,
    });
  }, [hubPreview]);
  const artifactLockBudget = useMemo(
    () => createLotusArtifactLockBudget(),
    [],
  );
  const artifactLockIdentityChecksum = useMemo(
    () => createLotusArtifactLockIdentityChecksum(),
    [],
  );
  const [phase, setPhase] = useState(DARK_POOL_PHASE.DORMANT);
  const [sceneReady, setSceneReady] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [petalTransitionPhase, setPetalTransitionPhase] =
    useState("idle");
  const [documentAssemblyPhase, setDocumentAssemblyPhase] =
    useState(LOTUS_DOCUMENT_ASSEMBLY_PHASE.READY);
  const [rememberedFocusId, setRememberedFocusId] = useState(
    () => hubRuntime.model.destinations[0]?.id ?? null,
  );
  const [retrievedIds, setRetrievedIds] = useState(
    () =>
      new Set(
        normalizeLotusHubRetrievedIds(
          hubRuntime.model,
          hubPreview?.retrievedIds,
        ),
      ),
  );
  const retrievedIdsRef = useRef(retrievedIds);
  const [retrievalAnnouncement, setRetrievalAnnouncement] =
    useState("");
  const [focusRestoreSequence, setFocusRestoreSequence] = useState(0);

  const wakeScene = useCallback(() => {
    invalidateRef.current?.();
  }, []);

  const resetTransientIntent = useCallback(() => {
    const motion = motionRef.current;
    motion.pointerX = 0;
    motion.pointerY = 0;
    motion.pointerActive = 0;
    motion.hover = 0;
    wakeScene();
  }, [wakeScene]);

  const resetWaterInteraction = useCallback(() => {
    resetTransientIntent();
    hubInteractionRef.current.hoveredId = null;
    hubInteractionRef.current.pressedId = null;
    motionRef.current.waterResetSequence += 1;
    wakeScene();
  }, [resetTransientIntent, wakeScene]);

  const cleanupActivePetalTransition = useCallback(
    (
      expectedOwner = null,
      { publishReadyState = true } = {},
    ) => {
      const activeOwner = activePetalTransitionRef.current;
      if (
        !activeOwner ||
        (expectedOwner && activeOwner !== expectedOwner)
      ) {
        return false;
      }

      const cleanupResult =
        cleanupLotusPetalTransitionState(activeOwner.state);
      if (!cleanupResult.changed) {
        return false;
      }

      activeOwner.timeline?.kill();
      documentAssemblyRuntimeRef.current?.resetForExit?.();
      activePetalTransitionRef.current = null;
      petalTransitionTimelineRef.current = null;
      documentAssemblyRef.current = null;
      motionRef.current.petalDissolveProgress = 0;
      motionRef.current.petalReturnOpacity = 1;

      if (publishReadyState && mountedRef.current) {
        motionRef.current.phase = DARK_POOL_PHASE.HUB_READY;
        setSelectedId(null);
        setPetalTransitionPhase("idle");
        setDocumentAssemblyPhase(
          LOTUS_DOCUMENT_ASSEMBLY_PHASE.READY,
        );
        setPhase(DARK_POOL_PHASE.HUB_READY);
      }

      wakeScene();
      return true;
    },
    [wakeScene],
  );

  useEffect(() => {
    mountedRef.current = true;

    const cacheBounds = () => {
      boundsRef.current = stageRef.current?.getBoundingClientRect() ?? null;
    };

    cacheBounds();
    window.addEventListener("resize", cacheBounds, { passive: true });

    return () => {
      mountedRef.current = false;
      window.removeEventListener("resize", cacheBounds);
    };
  }, []);

  useEffect(() => {
    if (
      hubRuntime.model.ok ||
      publicationFailureReportedRef.current
    ) {
      return;
    }

    publicationFailureReportedRef.current = true;
    onRouteFailure(
      new Error(`Lotus Hub publication blocked: ${hubRuntime.model.reason}.`),
    );
  }, [hubRuntime.model.ok, hubRuntime.model.reason, onRouteFailure]);

  const { contextSafe } = useGSAP(
    () => {
      if (!hubRuntime.model.ok) {
        return undefined;
      }

      const motion = motionRef.current;
      const cueTimeline = gsap.timeline({
        delay: 2.8,
        repeat: -1,
        repeatDelay: 5.6,
        paused: false,
        onUpdate: wakeScene,
      });

      cueTimeline
        .to(motion, {
          cue: 1,
          duration: 1.15,
          ease: "sine.inOut",
        })
        .to(motion, {
          cue: 0,
          duration: 1.85,
          ease: "sine.inOut",
        });

      cueTimelineRef.current = cueTimeline;

      const handleVisibility = () => {
        const shouldPause = document.hidden;
        if (shouldPause) {
          visibilityPlaybackRef.current = {
            cue:
              cueTimelineRef.current?.paused() === false,
            opening:
              openingTimelineRef.current?.paused() === false,
            petal:
              petalTransitionTimelineRef.current?.paused() ===
              false,
          };
          cueTimelineRef.current?.pause();
          openingTimelineRef.current?.pause();
          petalTransitionTimelineRef.current?.pause();
          resetWaterInteraction();
        } else {
          const playback = visibilityPlaybackRef.current;
          if (playback.cue) {
            cueTimelineRef.current?.play();
          }
          if (playback.opening) {
            openingTimelineRef.current?.play();
          }
          if (playback.petal) {
            petalTransitionTimelineRef.current?.play();
          }
          visibilityPlaybackRef.current = {
            cue: false,
            opening: false,
            petal: false,
          };
          wakeScene();
        }
      };

      document.addEventListener("visibilitychange", handleVisibility);
      window.addEventListener("blur", resetWaterInteraction);

      return () => {
        document.removeEventListener("visibilitychange", handleVisibility);
        window.removeEventListener("blur", resetWaterInteraction);
        cueTimelineRef.current?.kill();
        openingTimelineRef.current?.kill();
        cleanupActivePetalTransition(null, {
          publishReadyState: false,
        });
        cueTimelineRef.current = null;
        openingTimelineRef.current = null;
        petalTransitionTimelineRef.current = null;
        activePetalTransitionRef.current = null;
        transitionCaptureRef.current = null;
        visibilityPlaybackRef.current = {
          cue: false,
          opening: false,
          petal: false,
        };
        focusHubOnReadyRef.current = false;
        motionRef.current.petalDissolveProgress = 0;
        motionRef.current.petalReturnOpacity = 1;
      };
    },
    { scope: hubRuntime.model.ok ? rootRef : undefined },
  );

  useEffect(() => {
    if (!import.meta.env.DEV) {
      return undefined;
    }

    const readAssemblyState = () => {
      const owner = activePetalTransitionRef.current;
      const stormState =
        stormRuntimeRef.current?.getState?.() ?? null;
      const assemblyState =
        documentAssemblyRuntimeRef.current?.getState?.() ??
        null;
      if (!owner) {
        return null;
      }

      return Object.freeze({
        phaseEightProgress: Object.freeze({
          petalCaptureProgress:
            owner.state.progress.petalCaptureProgress,
          petalDissolveProgress:
            owner.state.progress.petalDissolveProgress,
          petalEscapeProgress:
            owner.state.progress.petalEscapeProgress,
          petalFloodProgress:
            owner.state.progress.petalFloodProgress,
          petalCoverProgress:
            owner.state.progress.petalCoverProgress,
          petalFinishProgress:
            owner.state.progress.petalFinishProgress,
        }),
        phase:
          assemblyState?.phase ??
          documentAssemblyPhase,
        documentAssemblyProgress:
          assemblyState?.documentAssemblyProgress ??
          owner.state.documentAssembly
            .documentAssemblyProgress,
        inputOwner: assemblyState?.inputOwner ?? null,
        held: assemblyState?.held ?? false,
        cohortProgress: assemblyState?.cohortProgress ?? null,
        looseOpacity: assemblyState?.looseOpacity ?? 0,
        cursor: assemblyState?.cursor ?? null,
        cursorInsideActivation:
          assemblyState?.cursorInsideActivation ?? false,
        transientStreamsDormant:
          assemblyState?.transientStreamsDormant ?? true,
        actionCount: assemblyState?.actionCount ?? 0,
        fullSwipeCount: assemblyState?.fullSwipeCount ?? 0,
        keyboardActionCount:
          assemblyState?.keyboardActionCount ?? 0,
        continuousHoldSwipes:
          assemblyState?.continuousHoldSwipes ?? 0,
        activeSwipeContribution:
          assemblyState?.activeSwipeContribution ?? 0,
        completedSwipeCount:
          assemblyState?.completedSwipeCount ?? 0,
        visibleLooseEdgeCounts:
          assemblyState?.visibleLooseEdgeCounts ?? null,
        activationArea: assemblyState?.activationArea ?? null,
        pathGeometry: assemblyState?.pathGeometry ?? null,
        edgeOrigins: assemblyState?.edgeOrigins ?? null,
        locked: assemblyState?.locked ?? false,
        identityChecksum:
          artifactLockIdentityChecksum,
        drawCounts: artifactLockBudget.drawCounts,
        drawVisibility:
          stormState?.drawVisibility ?? null,
        visibleLayerCount:
          stormState?.visibleLayerCount ?? 0,
        visibleDrawCount:
          stormState?.visibleDrawCount ?? 0,
        visibleInstanceCount:
          stormState?.visibleInstanceCount ?? 0,
        dormantLayerCount:
          stormState?.dormantLayerCount ?? 0,
        dormantDrawCount:
          stormState?.dormantDrawCount ?? 4,
        pdf: assemblyState?.pdf ?? null,
        canvasCount:
          rootRef.current?.querySelectorAll("canvas").length ??
          0,
        lotusRetired: [
          LOTUS_PETAL_TRANSITION_PHASES[4],
          LOTUS_PETAL_TRANSITION_PHASES[5],
          LOTUS_PETAL_TRANSITION_PHASES[6],
        ].includes(petalTransitionPhase),
        darkPoolRetired: [
          LOTUS_PETAL_TRANSITION_PHASES[4],
          LOTUS_PETAL_TRANSITION_PHASES[5],
          LOTUS_PETAL_TRANSITION_PHASES[6],
        ].includes(petalTransitionPhase),
        demandRenderActive:
          assemblyState?.demandRenderActive ?? false,
        destinationCallbackCount: 0,
        completionCallbackCount:
          assemblyState?.completionCallbackCount ?? 0,
        performance:
          assemblyState?.performance ?? null,
      });
    };

    const reviewController = Object.freeze({
      getState() {
        const owner = activePetalTransitionRef.current;
        const stormState =
          stormRuntimeRef.current?.getState?.() ?? null;
        const assemblyState = readAssemblyState();
        return owner
          ? Object.freeze({
              transitionId: owner.state.transitionId,
              selectedId:
                owner.state.selectionSnapshot.destinationId,
              phase: petalTransitionPhase,
              captureProgress:
                owner.state.progress.petalCaptureProgress,
              dissolveProgress:
                owner.state.progress.petalDissolveProgress,
              escapeProgress:
                owner.state.progress.petalEscapeProgress,
              stormProgress:
                owner.state.progress.petalFloodProgress,
              coverProgress:
                owner.state.progress.petalCoverProgress,
              finishProgress:
                owner.state.progress.petalFinishProgress,
              clearingProgress:
                owner.state.progress.petalFinishProgress,
              instanceCounts:
                stormState?.instanceCounts ?? null,
              layerVisibility:
                stormState?.layerVisibility ?? null,
              visibleLayerCount:
                stormState?.visibleLayerCount ?? 0,
              visibleDrawCount:
                stormState?.visibleDrawCount ?? 0,
              visibleInstanceCount:
                stormState?.visibleInstanceCount ?? 0,
              culledLayerCount:
                stormState?.culledLayerCount ?? 0,
              dormantLayerCount:
                stormState?.dormantLayerCount ?? 0,
              dormantDrawCount:
                stormState?.dormantDrawCount ?? 4,
              sceneRetired:
                stormState?.sceneRetired ?? false,
              assembleReady:
                petalTransitionPhase ===
                LOTUS_PETAL_TRANSITION_PHASES[6],
              documentAssemblyPhase:
                assemblyState?.phase ??
                LOTUS_DOCUMENT_ASSEMBLY_PHASE.READY,
              documentAssemblyProgress:
                assemblyState?.documentAssemblyProgress ?? 0,
              inputOwner:
                assemblyState?.inputOwner ?? null,
              held: assemblyState?.held ?? false,
              cohortProgress:
                assemblyState?.cohortProgress ?? null,
              looseOpacity:
                assemblyState?.looseOpacity ?? 0,
              cursor: assemblyState?.cursor ?? null,
              cursorInsideActivation:
                assemblyState?.cursorInsideActivation ?? false,
              transientStreamsDormant:
                assemblyState?.transientStreamsDormant ?? true,
              actionCount:
                assemblyState?.actionCount ?? 0,
              fullSwipeCount:
                assemblyState?.fullSwipeCount ?? 0,
              keyboardActionCount:
                assemblyState?.keyboardActionCount ?? 0,
              continuousHoldSwipes:
                assemblyState?.continuousHoldSwipes ?? 0,
              activeSwipeContribution:
                assemblyState?.activeSwipeContribution ?? 0,
              completedSwipeCount:
                assemblyState?.completedSwipeCount ?? 0,
              visibleLooseEdgeCounts:
                assemblyState?.visibleLooseEdgeCounts ?? null,
              activationArea:
                assemblyState?.activationArea ?? null,
              pathGeometry:
                assemblyState?.pathGeometry ?? null,
              edgeOrigins:
                assemblyState?.edgeOrigins ?? null,
              locked: assemblyState?.locked ?? false,
              identityChecksum:
                artifactLockIdentityChecksum,
              drawCounts:
                artifactLockBudget.drawCounts,
              drawVisibility:
                stormState?.drawVisibility ?? null,
              pdf: assemblyState?.pdf ?? null,
              canvasCount:
                assemblyState?.canvasCount ?? 0,
              demandRenderActive:
                petalTransitionPhase ===
                LOTUS_PETAL_TRANSITION_PHASES[6]
                  ? (assemblyState?.demandRenderActive ??
                    false)
                  : owner.timeline.paused() === false &&
                    owner.timeline.progress() < 1,
              destinationCallbackCount: 0,
              completionCallbackCount:
                assemblyState?.completionCallbackCount ?? 0,
              obsoleteDestinationHandoffFired: false,
              paused: owner.timeline.paused(),
            })
          : null;
      },
      getAssemblyState() {
        return readAssemblyState();
      },
      pause() {
        const owner = activePetalTransitionRef.current;
        if (!owner) {
          return false;
        }

        owner.timeline.pause();
        wakeScene();
        return true;
      },
      resume() {
        const owner = activePetalTransitionRef.current;
        if (!owner) {
          return false;
        }

        owner.timeline.resume();
        wakeScene();
        return true;
      },
      seekEscape(requestedProgress) {
        const owner = activePetalTransitionRef.current;
        const escapeStart =
          owner?.timeline.labels[
            LOTUS_PETAL_TRANSITION_PHASES[2]
          ];
        if (!owner || !Number.isFinite(escapeStart)) {
          return null;
        }

        const progress = Math.max(
          0,
          Math.min(
            1,
            Number.isFinite(requestedProgress)
              ? requestedProgress
              : 0,
          ),
        );
        owner.timeline.pause(
          escapeStart +
            progress *
              LOTUS_PETAL_TRANSITION_DEFAULTS.timeline
                .escapeDuration,
          false,
        );
        owner.state.progress.petalEscapeProgress = progress;
        owner.state.progress.petalFloodProgress = 0;
        owner.state.progress.petalCoverProgress = 0;
        setPetalTransitionPhase(
          LOTUS_PETAL_TRANSITION_PHASES[2],
        );
        wakeScene();
        return Object.freeze({
          selectedId:
            owner.state.selectionSnapshot.destinationId,
          escapeProgress:
            owner.state.progress.petalEscapeProgress,
        });
      },
      seekStorm(requestedProgress) {
        const owner = activePetalTransitionRef.current;
        const stormStart =
          owner?.timeline.labels[
            LOTUS_PETAL_TRANSITION_PHASES[3]
          ];
        if (!owner || !Number.isFinite(stormStart)) {
          return null;
        }

        const progress = Math.max(
          0,
          Math.min(
            1,
            Number.isFinite(requestedProgress)
              ? requestedProgress
              : 0,
          ),
        );
        owner.timeline.pause(
          stormStart +
            progress *
              LOTUS_PETAL_TRANSITION_DEFAULTS.timeline
                .stormDuration,
          false,
        );
        owner.state.progress.petalFloodProgress = progress;
        owner.state.progress.petalCoverProgress =
          progress >= 1 ? 1 : 0;
        const sceneRetired =
          canRetireLotusSceneForFragmentStorm(
            owner.state.progress,
          );
        setPetalTransitionPhase(
          sceneRetired
            ? LOTUS_PETAL_TRANSITION_PHASES[4]
            : LOTUS_PETAL_TRANSITION_PHASES[3],
        );
        wakeScene();
        return Object.freeze({
          selectedId:
            owner.state.selectionSnapshot.destinationId,
          stormProgress:
            owner.state.progress.petalFloodProgress,
          sceneRetired,
        });
      },
      seekClearing(requestedProgress) {
        const owner = activePetalTransitionRef.current;
        const clearingStart =
          owner?.timeline.labels[
            LOTUS_PETAL_TRANSITION_PHASES[5]
          ];
        if (!owner || !Number.isFinite(clearingStart)) {
          return null;
        }

        const progress = Math.max(
          0,
          Math.min(
            1,
            Number.isFinite(requestedProgress)
              ? requestedProgress
              : 0,
          ),
        );
        owner.timeline.pause(
          clearingStart +
            progress *
              LOTUS_PETAL_TRANSITION_DEFAULTS.timeline
                .clearingDuration,
          false,
        );
        owner.state.progress.petalFloodProgress = 1;
        owner.state.progress.petalCoverProgress = 1;
        owner.state.progress.petalFinishProgress = progress;
        setPetalTransitionPhase(
          progress >= 1
            ? LOTUS_PETAL_TRANSITION_PHASES[6]
            : LOTUS_PETAL_TRANSITION_PHASES[5],
        );
        wakeScene();
        return Object.freeze({
          selectedId:
            owner.state.selectionSnapshot.destinationId,
          clearingProgress:
            owner.state.progress.petalFinishProgress,
          assembleReady: progress >= 1,
        });
      },
      seekAssembly(requestedProgress) {
        const progress =
          documentAssemblyRuntimeRef.current?.seek?.(
            requestedProgress,
          );
        if (progress === null || progress === undefined) {
          return null;
        }
        wakeScene();
        return readAssemblyState();
      },
      setLayerVisibility(requestedVisibility) {
        return (
          stormRuntimeRef.current?.setLayerVisibility?.(
            requestedVisibility,
          ) ?? null
        );
      },
    });

    window.__lotusFragmentStormReview = reviewController;
    return () => {
      if (
        window.__lotusFragmentStormReview === reviewController
      ) {
        delete window.__lotusFragmentStormReview;
      }
    };
  }, [
    artifactLockBudget.drawCounts,
    artifactLockIdentityChecksum,
    documentAssemblyPhase,
    petalTransitionPhase,
    wakeScene,
  ]);

  const activateLotus = contextSafe(
    ({ focusHubOnReady = false } = {}) => {
      const motion = motionRef.current;

      if (
        !canActivateDarkPool(
          motion.phase,
          sceneReady,
          hubRuntime.model.ok,
        )
      ) {
        return false;
      }

      resetTransientIntent();
      motion.focus = 0;
      hubInteractionRef.current.hoveredId = null;
      hubInteractionRef.current.pressedId = null;
      focusHubOnReadyRef.current = focusHubOnReady === true;
      motion.phase = DARK_POOL_PHASE.OPENING;
      setPhase(DARK_POOL_PHASE.OPENING);
      cueTimelineRef.current?.kill();
      cueTimelineRef.current = null;

      const openingTimeline = gsap.timeline({
        defaults: { ease: "power2.inOut" },
        onUpdate: wakeScene,
        onComplete: () => {
          motion.phase = DARK_POOL_PHASE.HUB_READY;
          if (mountedRef.current) {
            setPhase(DARK_POOL_PHASE.HUB_READY);
            if (focusHubOnReadyRef.current) {
              setFocusRestoreSequence((sequence) => sequence + 1);
            }
          }
          focusHubOnReadyRef.current = false;
          wakeScene();
        },
      });

      openingTimeline
        .addLabel("recognition", 0)
        .to(
          motion,
          {
            recognition: 1,
            cue: 0,
            duration: 0.3,
            ease: "sine.out",
          },
          "recognition",
        )
        .to(
          motion,
          {
            cameraTopDown: 1,
            duration: 1.25,
            ease: "power2.inOut",
          },
          "recognition",
        )
        .addLabel("pressure", "recognition+=0.18")
        .to(
          motion,
          {
            pressure: 1,
            duration: 0.52,
            ease: "power3.in",
          },
          "pressure",
        )
        .addLabel("rise", "pressure+=0.22")
        .to(
          motion,
          {
            rise: 1,
            duration: 0.82,
            ease: "power3.out",
          },
          "rise",
        )
        .addLabel("unfurl", "rise+=0.34")
        .to(
          motion,
          {
            open: 1,
            duration: 1.28,
            ease: "power3.inOut",
          },
          "unfurl",
        )
        .addLabel("settle", "unfurl+=0.9")
        .to(
          motion,
          {
            pressure: 0,
            settle: 1,
            duration: 0.82,
            ease: "sine.out",
          },
          "settle",
        );

      openingTimelineRef.current = openingTimeline;
      return true;
    },
  );

  const activateLotusDestination = contextSafe((destinationId) => {
    const motion = motionRef.current;
    const activeTransitionState =
      activePetalTransitionRef.current?.state ?? null;
    if (
      !canActivateLotusHubDestination(
        motion.phase,
        activeTransitionState,
      )
    ) {
      return false;
    }

    const snapshot = createLotusHubSelectionSnapshot(
      hubRuntime.model,
      destinationId,
      retrievedIdsRef.current,
    );
    if (!snapshot) {
      return false;
    }

    const sourceCapture =
      transitionCaptureRef.current?.(snapshot.destinationId) ??
      null;
    if (!sourceCapture) {
      onRouteFailure(
        new Error(
          `Lotus petal capture failed for "${snapshot.destinationId}".`,
        ),
      );
      return false;
    }

    transitionSequenceRef.current += 1;
    const captureResult = captureLotusPetalTransition(
      activeTransitionState,
      {
        transitionId: `petal-transition-${transitionSequenceRef.current}`,
        selectionSnapshot: snapshot,
        sourceCapture,
      },
    );
    if (!captureResult.accepted) {
      return false;
    }

    const transitionState = captureResult.state;
    const transitionProgress = transitionState.progress;
    const disassemblyMotion = {
      dissolveProgress:
        transitionProgress.petalDissolveProgress,
    };
    const timing =
      LOTUS_PETAL_TRANSITION_DEFAULTS.timeline;
    let petalTransitionTimeline = null;
    let transitionOwner = null;
    const publishStormCovered = () => {
      if (
        !mountedRef.current ||
        activePetalTransitionRef.current !== transitionOwner
      ) {
        return;
      }

      if (
        !canRetireLotusSceneForFragmentStorm(
          transitionProgress,
        )
      ) {
        onRouteFailure(
          new Error(
            "The Lotus scene cannot retire before complete fragment storm coverage.",
          ),
        );
        return;
      }

      setPetalTransitionPhase(
        LOTUS_PETAL_TRANSITION_PHASES[4],
      );
      wakeScene();
    };
    const publishAssembleReady = () => {
      if (
        !mountedRef.current ||
        activePetalTransitionRef.current !== transitionOwner
      ) {
        return;
      }

      const clearingState =
        createLotusFragmentStormClearingState({
          progress: transitionProgress,
          sceneRetired: true,
          destinationCallbackCount: 0,
        });
      if (!clearingState.assembleReady) {
        onRouteFailure(
          new Error(
            "The fragment storm cannot publish assemble-ready before the frame is empty.",
          ),
        );
        return;
      }

      setPetalTransitionPhase(
        LOTUS_PETAL_TRANSITION_PHASES[6],
      );
      wakeScene();
    };

    try {
      petalTransitionTimeline = gsap.timeline({
        paused: true,
        defaults: { overwrite: "auto" },
        onUpdate: wakeScene,
      });

      petalTransitionTimeline
        .addLabel(LOTUS_PETAL_TRANSITION_PHASES[0], 0)
        .set(
          transitionProgress,
          { petalCaptureProgress: 1 },
          LOTUS_PETAL_TRANSITION_PHASES[0],
        )
        .addLabel(
          LOTUS_PETAL_TRANSITION_PHASES[1],
          LOTUS_PETAL_TRANSITION_PHASES[0],
        )
        .addLabel(
          "disintegrate",
          LOTUS_PETAL_TRANSITION_PHASES[1],
        )
        .to(
          disassemblyMotion,
          {
            dissolveProgress: 1,
            duration: timing.disassembleDuration,
            ease: "sine.inOut",
            onStart: () => {
              if (
                mountedRef.current &&
                activePetalTransitionRef.current ===
                  transitionOwner
              ) {
                setPetalTransitionPhase(
                  LOTUS_PETAL_TRANSITION_PHASES[1],
                );
              }
            },
            onUpdate: () => {
              advanceLotusPetalDisassemblyProgress(
                transitionProgress,
                disassemblyMotion.dissolveProgress,
              );
            },
          },
          LOTUS_PETAL_TRANSITION_PHASES[1],
        )
        .addLabel("petal-disintegrated")
        .addLabel(
          LOTUS_PETAL_TRANSITION_PHASES[2],
          `${LOTUS_PETAL_TRANSITION_PHASES[1]}+=${timing.escapeStartOffset}`,
        )
        .to(
          transitionProgress,
          {
            petalEscapeProgress: 1,
            duration: timing.escapeDuration,
            ease: "power1.inOut",
            onStart: () => {
              if (
                mountedRef.current &&
                activePetalTransitionRef.current ===
                  transitionOwner
              ) {
                setPetalTransitionPhase(
                  LOTUS_PETAL_TRANSITION_PHASES[2],
                );
              }
            },
          },
          LOTUS_PETAL_TRANSITION_PHASES[2],
        )
        .addLabel(
          LOTUS_PETAL_TRANSITION_PHASES[3],
          `${LOTUS_PETAL_TRANSITION_PHASES[1]}+=${timing.stormStartOffset}`,
        )
        .to(
          transitionProgress,
          {
            petalFloodProgress: 1,
            duration: timing.stormDuration,
            ease: "none",
            onStart: () => {
              if (
                mountedRef.current &&
                activePetalTransitionRef.current ===
                  transitionOwner
              ) {
                setPetalTransitionPhase(
                  LOTUS_PETAL_TRANSITION_PHASES[3],
                );
              }
            },
          },
          LOTUS_PETAL_TRANSITION_PHASES[3],
        )
        .addLabel(
          LOTUS_PETAL_TRANSITION_PHASES[4],
          `${LOTUS_PETAL_TRANSITION_PHASES[3]}+=${timing.stormDuration}`,
        )
        .set(
          transitionProgress,
          { petalCoverProgress: 1 },
          LOTUS_PETAL_TRANSITION_PHASES[4],
        )
        .call(
          publishStormCovered,
          null,
          LOTUS_PETAL_TRANSITION_PHASES[4],
        )
        .addLabel(
          LOTUS_PETAL_TRANSITION_PHASES[5],
          LOTUS_PETAL_TRANSITION_PHASES[4],
        )
        .to(
          transitionProgress,
          {
            petalFinishProgress: 1,
            duration: timing.clearingDuration,
            ease: "none",
            onStart: () => {
              if (
                mountedRef.current &&
                activePetalTransitionRef.current ===
                  transitionOwner
              ) {
                setPetalTransitionPhase(
                  LOTUS_PETAL_TRANSITION_PHASES[5],
                );
              }
            },
          },
          LOTUS_PETAL_TRANSITION_PHASES[5],
        )
        .addLabel(
          LOTUS_PETAL_TRANSITION_PHASES[6],
          `${LOTUS_PETAL_TRANSITION_PHASES[5]}+=${timing.clearingDuration}`,
        )
        .call(
          publishAssembleReady,
          null,
          LOTUS_PETAL_TRANSITION_PHASES[6],
        );

      transitionOwner = Object.freeze({
        state: transitionState,
        timeline: petalTransitionTimeline,
      });
    } catch (error) {
      petalTransitionTimeline?.kill();
      onRouteFailure(error);
      return false;
    }

    activePetalTransitionRef.current = transitionOwner;
    petalTransitionTimelineRef.current =
      petalTransitionTimeline;
    documentAssemblyRef.current =
      transitionState.documentAssembly;
    hubInteractionRef.current.hoveredId = null;
    hubInteractionRef.current.pressedId = null;
    motion.petalDissolveProgress = 0;
    motion.petalReturnOpacity = 1;
    motion.phase = DARK_POOL_PHASE.HUB_TRANSITION_BUSY;
    setSelectedId(snapshot.destinationId);
    setRememberedFocusId(snapshot.destinationId);
    setPetalTransitionPhase(
      LOTUS_PETAL_TRANSITION_PHASES[0],
    );
    setDocumentAssemblyPhase(
      LOTUS_DOCUMENT_ASSEMBLY_PHASE.READY,
    );
    setPhase(DARK_POOL_PHASE.HUB_TRANSITION_BUSY);
    wakeScene();

    try {
      petalTransitionTimeline.play(0);
    } catch (error) {
      cleanupActivePetalTransition(transitionOwner);
      onRouteFailure(error);
      return false;
    }

    return true;
  });

  const completeLotusReturn = useCallback(
    (destinationId) => {
      const transitionOwner =
        activePetalTransitionRef.current;
      if (
        transitionOwner?.state.selectionSnapshot.destinationId !==
        destinationId
      ) {
        return false;
      }

      const result = createLotusHubReturnResult(
        hubRuntime.model,
        retrievedIdsRef.current,
        destinationId,
      );
      if (!result) {
        return false;
      }

      const nextRetrievedIds = new Set(result.retrievedIds);
      retrievedIdsRef.current = nextRetrievedIds;
      setRetrievedIds(nextRetrievedIds);
      setRetrievalAnnouncement(result.announcement);
      setSelectedId(null);
      setRememberedFocusId(result.destinationId);
      setFocusRestoreSequence((sequence) => sequence + 1);
      hubInteractionRef.current.hoveredId = null;
      hubInteractionRef.current.pressedId = null;
      cleanupActivePetalTransition(transitionOwner, {
        publishReadyState: false,
      });
      motionRef.current.phase = DARK_POOL_PHASE.HUB_READY;
      setPetalTransitionPhase("idle");
      setPhase(DARK_POOL_PHASE.HUB_READY);
      wakeScene();
      return true;
    },
    [cleanupActivePetalTransition, hubRuntime.model, wakeScene],
  );

  useEffect(() => {
    if (!hubControllerRef || typeof hubControllerRef !== "object") {
      return undefined;
    }

    const controller = Object.freeze({
      completeReturn: completeLotusReturn,
    });
    hubControllerRef.current = controller;

    return () => {
      if (hubControllerRef.current === controller) {
        hubControllerRef.current = null;
      }
    };
  }, [completeLotusReturn, hubControllerRef]);

  const handleHubRovingFocusChange = useCallback(
    (destinationId) => {
      if (
        hubRuntime.model.destinations.some(
          (destination) => destination.id === destinationId,
        )
      ) {
        setRememberedFocusId(destinationId);
      }
    },
    [hubRuntime.model.destinations],
  );

  const handleHubFocusChange = useCallback(
    (destinationId) => {
      hubInteractionRef.current.focusedId = destinationId;
      wakeScene();
    },
    [wakeScene],
  );

  const handleHubPressChange = useCallback(
    (destinationId) => {
      hubInteractionRef.current.pressedId = destinationId;
      wakeScene();
    },
    [wakeScene],
  );

  const handlePointerMove = useCallback(
    (event) => {
      const bounds = boundsRef.current;
      if (!bounds || phase !== DARK_POOL_PHASE.DORMANT) {
        return;
      }

      const motion = motionRef.current;
      motion.pointerX = Math.max(
        -1,
        Math.min(1, ((event.clientX - bounds.left) / bounds.width) * 2 - 1),
      );
      motion.pointerY = Math.max(
        -1,
        Math.min(1, 1 - ((event.clientY - bounds.top) / bounds.height) * 2),
      );
      motion.pointerActive = 1;
      motion.pointerEventSequence += 1;
      motion.pointerEventTime = event.timeStamp;
      wakeScene();
    },
    [phase, wakeScene],
  );

  const handlePointerLeave = useCallback(() => {
    resetWaterInteraction();
  }, [resetWaterInteraction]);

  const handleHoverChange = useCallback(
    (hovered) => {
      motionRef.current.hover = hovered ? 1 : 0;
      wakeScene();
    },
    [wakeScene],
  );

  const handleFocusChange = useCallback(
    (focused) => {
      motionRef.current.focus = focused ? 1 : 0;
      wakeScene();
    },
    [wakeScene],
  );

  const handleSceneReady = useCallback(() => {
    if (!mountedRef.current) {
      return;
    }
    setSceneReady(true);
    wakeScene();
  }, [wakeScene]);

  const handleRuntimeFailure = useCallback(() => {
    if (mountedRef.current) {
      onRouteFailure();
    }
  }, [onRouteFailure]);

  const handleEvidenceClick = useCallback(
    (event) => {
      if (!isPlainNavigation(event)) {
        return;
      }

      event.preventDefault();
      documentAssemblyRuntimeRef.current?.resetForExit?.();
      onExitToEvidence("#evidence");
    },
    [onExitToEvidence],
  );

  const operable = canActivateDarkPool(
    phase,
    sceneReady,
    hubRuntime.model.ok,
  );
  const controlState = operable
    ? "Lotus ready to open"
    : phase === DARK_POOL_PHASE.OPENING
      ? "Lotus opening"
      : "Lotus open";
  const sceneRetired = [
    LOTUS_PETAL_TRANSITION_PHASES[4],
    LOTUS_PETAL_TRANSITION_PHASES[5],
    LOTUS_PETAL_TRANSITION_PHASES[6],
  ].includes(petalTransitionPhase);
  const assembleReady =
    petalTransitionPhase === LOTUS_PETAL_TRANSITION_PHASES[6];

  if (!hubRuntime.model.ok) {
    return null;
  }

  return (
    <main
      ref={rootRef}
      className="cinematic-route"
      data-cinematic-phase={phase}
      data-focus-restore-sequence={focusRestoreSequence}
      data-hub-fixture={hubPreview?.key}
      data-petal-source-captured={
        activePetalTransitionRef.current ? "true" : "false"
      }
      data-petal-transition-id={
        activePetalTransitionRef.current?.state.transitionId ??
        undefined
      }
      data-petal-transition-phase={petalTransitionPhase}
      data-fragment-storm-covered={
        sceneRetired ? "true" : "false"
      }
      data-assemble-ready={assembleReady ? "true" : "false"}
      data-document-assembly-phase={documentAssemblyPhase}
      data-remembered-focus-id={rememberedFocusId ?? undefined}
      data-scene-ready={sceneReady ? "true" : "false"}
      data-selected-id={selectedId ?? undefined}
    >
      <h1 className="visually-hidden">Lotus experience</h1>

      <nav
        className="cinematic-utility"
        aria-label="Cinematic utility"
        onPointerEnter={resetTransientIntent}
      >
        <a
          href="#evidence"
          data-document-assembly-excluded="true"
          onClick={handleEvidenceClick}
        >
          Evidence
        </a>
      </nav>

      {hubPreview?.marker ? (
        <p className="cinematic-preview-marker">{hubPreview.marker}</p>
      ) : null}

      <section
        ref={stageRef}
        className="dark-pool-stage"
        aria-label="Lotus scene"
        onPointerMoveCapture={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
      >
        <Suspense fallback={null}>
          <DarkPoolScene
            documentAssemblyRef={documentAssemblyRef}
            invalidateRef={invalidateRef}
            hubInteractionRef={hubInteractionRef}
            hubLayout={hubRuntime.layout}
            motionRef={motionRef}
            onActivate={activateLotus}
            onDestinationActivate={activateLotusDestination}
            onHoverChange={handleHoverChange}
            onReady={handleSceneReady}
            onRuntimeFailure={handleRuntimeFailure}
            retrievedIds={retrievedIds}
            sceneRetired={sceneRetired}
            selectedId={selectedId}
            stormRuntimeRef={stormRuntimeRef}
            transitionCaptureRef={transitionCaptureRef}
            transitionRef={activePetalTransitionRef}
          />
        </Suspense>
      </section>

      {assembleReady && documentAssemblyRef.current ? (
        <LotusDocumentAssembly
          active={assembleReady}
          assemblyRef={documentAssemblyRef}
          onPhaseChange={setDocumentAssemblyPhase}
          rootRef={rootRef}
          runtimeRef={documentAssemblyRuntimeRef}
          wakeScene={wakeScene}
        />
      ) : null}

      <div className="cinematic-semantic-layer">
        {phase === DARK_POOL_PHASE.HUB_READY ||
        phase === DARK_POOL_PHASE.HUB_TRANSITION_BUSY ? (
          <LotusHubControls
            destinations={hubRuntime.model.destinations}
            focusRestoreSequence={focusRestoreSequence}
            neighbors={hubRuntime.neighbors}
            onActivate={activateLotusDestination}
            onFocusChange={handleHubFocusChange}
            onPressChange={handleHubPressChange}
            onRovingFocusChange={handleHubRovingFocusChange}
            phase={phase}
            rememberedFocusId={rememberedFocusId}
            retrievedIds={retrievedIds}
            selectedId={selectedId}
          />
        ) : (
          <button
            className="cinematic-lotus-control"
            type="button"
            aria-label="Open the lotus"
            aria-describedby="cinematic-lotus-status"
            disabled={!operable}
            onClick={(event) => {
              activateLotus({
                focusHubOnReady: event.detail === 0,
              });
            }}
            onFocus={() => handleFocusChange(true)}
            onBlur={() => handleFocusChange(false)}
          >
            Open the lotus
          </button>
        )}
        <span id="cinematic-lotus-status" className="visually-hidden">
          {controlState}
        </span>
        <p
          className="visually-hidden"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {retrievalAnnouncement}
        </p>
      </div>
    </main>
  );
}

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
import LotusHubControls from "./LotusHubControls.jsx";
import "../cinematic.css";

const DarkPoolScene = lazy(() => import("./DarkPoolScene.jsx"));

const PETAL_DISSOLVE_TIMING = Object.freeze({
  complete: 1.15,
  release: 3.25,
  tail: 0.18,
  restore: 0.28,
  settle: 0.12,
});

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
  onDestinationHandoff = () => {},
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
  const selectionCommitRef = useRef(null);
  const selectionSnapshotRef = useRef(null);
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
  const [phase, setPhase] = useState(DARK_POOL_PHASE.DORMANT);
  const [sceneReady, setSceneReady] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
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
        cueTimelineRef.current?.paused(shouldPause);
        openingTimelineRef.current?.paused(shouldPause);
        petalTransitionTimelineRef.current?.paused(shouldPause);
        if (shouldPause) {
          resetWaterInteraction();
        } else {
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
        petalTransitionTimelineRef.current?.kill();
        selectionCommitRef.current?.kill();
        cueTimelineRef.current = null;
        openingTimelineRef.current = null;
        petalTransitionTimelineRef.current = null;
        selectionCommitRef.current = null;
        selectionSnapshotRef.current = null;
        focusHubOnReadyRef.current = false;
        motionRef.current.petalDissolveProgress = 0;
        motionRef.current.petalReturnOpacity = 1;
      };
    },
    { scope: hubRuntime.model.ok ? rootRef : undefined },
  );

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
    if (
      !canActivateLotusHubDestination(
        motion.phase,
        selectionSnapshotRef.current,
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

    selectionSnapshotRef.current = snapshot;
    petalTransitionTimelineRef.current?.kill();
    hubInteractionRef.current.hoveredId = null;
    hubInteractionRef.current.pressedId = null;
    motion.petalDissolveProgress = 0;
    motion.petalReturnOpacity = 1;
    motion.phase = DARK_POOL_PHASE.HUB_TRANSITION_BUSY;
    setSelectedId(snapshot.destinationId);
    setRememberedFocusId(snapshot.destinationId);
    setPhase(DARK_POOL_PHASE.HUB_TRANSITION_BUSY);
    wakeScene();

    selectionCommitRef.current = gsap.delayedCall(0.16, () => {
      selectionCommitRef.current = null;
      if (
        mountedRef.current &&
        selectionSnapshotRef.current === snapshot
      ) {
        onDestinationHandoff(snapshot);
      }
    });

    const petalTransitionTimeline = gsap.timeline({
      defaults: { overwrite: "auto" },
      onUpdate: wakeScene,
      onComplete: () => {
        petalTransitionTimelineRef.current = null;
        if (
          !mountedRef.current ||
          selectionSnapshotRef.current !== snapshot
        ) {
          return;
        }

        motion.petalDissolveProgress = 0;
        motion.petalReturnOpacity = 1;
        motion.phase = DARK_POOL_PHASE.HUB_READY;
        selectionSnapshotRef.current = null;
        setSelectedId(null);
        setPhase(DARK_POOL_PHASE.HUB_READY);
        wakeScene();
      },
    });

    petalTransitionTimeline
      .addLabel("disintegrate", 0)
      .to(
        motion,
        {
          petalDissolveProgress: PETAL_DISSOLVE_TIMING.complete,
          duration: PETAL_DISSOLVE_TIMING.release,
          ease: "sine.inOut",
        },
        "disintegrate",
      )
      .addLabel("petal-disintegrated")
      .to(motion, {
        petalDissolveProgress: PETAL_DISSOLVE_TIMING.complete,
        duration: PETAL_DISSOLVE_TIMING.tail,
        ease: "none",
      })
      .addLabel("idle-return")
      .set(motion, {
        petalDissolveProgress: 0,
        petalReturnOpacity: 0,
      })
      .to(motion, {
        petalReturnOpacity: 1,
        duration: PETAL_DISSOLVE_TIMING.restore,
        ease: "sine.out",
      })
      .addLabel("settle")
      .to(motion, {
        petalReturnOpacity: 1,
        duration: PETAL_DISSOLVE_TIMING.settle,
        ease: "none",
      });

    petalTransitionTimelineRef.current = petalTransitionTimeline;

    return true;
  });

  const completeLotusReturn = useCallback(
    (destinationId) => {
      if (
        selectionSnapshotRef.current?.destinationId !== destinationId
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
      petalTransitionTimelineRef.current?.kill();
      petalTransitionTimelineRef.current = null;
      motionRef.current.petalDissolveProgress = 0;
      motionRef.current.petalReturnOpacity = 1;
      selectionCommitRef.current?.kill();
      selectionCommitRef.current = null;
      selectionSnapshotRef.current = null;
      motionRef.current.phase = DARK_POOL_PHASE.HUB_READY;
      setPhase(DARK_POOL_PHASE.HUB_READY);
      wakeScene();
      return true;
    },
    [hubRuntime.model, wakeScene],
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
        <a href="#evidence" onClick={handleEvidenceClick}>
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
            selectedId={selectedId}
          />
        </Suspense>
      </section>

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

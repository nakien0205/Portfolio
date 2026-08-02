import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS,
  LOTUS_DOCUMENT_ASSEMBLY_PHASE,
  advanceLotusDocumentSwipe,
  advanceLotusLooseFragmentFade,
  clampLotusDocumentAssemblyProgress,
  createLotusDocumentActivationArea,
  createLotusDocumentAssemblyOwner,
  createLotusDocumentSwipeAction,
  createLotusVirtualSwipe,
  finishLotusDocumentSwipe,
  getLotusDocumentLockedProgress,
  isPointInLotusDocumentActivationArea,
} from "../lotusDocumentAssembly.js";

export const LOTUS_CV_PDF_PATH =
  "/assets/Nguyen-Trung-Kien-CV.pdf";

function isSwipeKey(key) {
  return key === " " || key === "Enter";
}

function keyboardOwner(key) {
  return key === " " ? "Space" : "Enter";
}

function percentile(sortedValues, percentileValue) {
  if (sortedValues.length === 0) {
    return 0;
  }
  const index = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil(sortedValues.length * percentileValue) - 1),
  );
  return sortedValues[index];
}

export default function LotusDocumentAssembly({
  active,
  assemblyRef,
  onPhaseChange,
  rootRef,
  runtimeRef,
  wakeScene,
}) {
  const controlRef = useRef(null);
  const pageOutlineRef = useRef(null);
  const documentRegionRef = useRef(null);
  const artifactRootRef = useRef(null);
  const animationFrameRef = useRef(0);
  const lastFrameTimeRef = useRef(null);
  const pointerIdRef = useRef(null);
  const virtualSwipeRef = useRef(null);
  const pendingKeyRef = useRef(null);
  const frameIntervalsRef = useRef([]);
  const mountedRef = useRef(false);
  const runFrameRef = useRef(null);
  const [phase, setPhase] = useState(
    LOTUS_DOCUMENT_ASSEMBLY_PHASE.READY,
  );
  const [announcement, setAnnouncement] = useState("");
  const [pdfLoaded, setPdfLoaded] = useState(false);
  const phaseRef = useRef(phase);
  const pdfLoadedRef = useRef(pdfLoaded);

  phaseRef.current = phase;
  pdfLoadedRef.current = pdfLoaded;

  const publishPhase = useCallback(
    (nextPhase) => {
      const owner = assemblyRef.current;
      if (owner) {
        owner.phase = nextPhase;
      }
      if (phaseRef.current === nextPhase) {
        return;
      }
      phaseRef.current = nextPhase;
      if (mountedRef.current) {
        setPhase(nextPhase);
        onPhaseChange?.(nextPhase);
      }
    },
    [assemblyRef, onPhaseChange],
  );

  const publishVisualState = useCallback(() => {
    const owner = assemblyRef.current;
    if (!owner) {
      return;
    }
    const progress = getLotusDocumentLockedProgress(owner);
    owner.documentAssemblyProgress = progress;
    const root = artifactRootRef.current;
    if (root) {
      root.style.setProperty("--document-assembly-progress", String(progress));
      root.style.setProperty(
        "--document-loose-opacity",
        String(clampLotusDocumentAssemblyProgress(owner.looseOpacity)),
      );
      root.style.setProperty(
        "--document-handoff-progress",
        String(clampLotusDocumentAssemblyProgress(owner.handoffProgress ?? 0)),
      );
      root.dataset.assemblyProgress = progress.toFixed(4);
      root.dataset.looseOpacity = clampLotusDocumentAssemblyProgress(
        owner.looseOpacity,
      ).toFixed(4);
    }
    wakeScene();
  }, [assemblyRef, wakeScene]);

  const readActivationArea = useCallback(() => {
    const rect = pageOutlineRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    return createLotusDocumentActivationArea({ pageRect: rect });
  }, []);

  const setCursorFromClientPoint = useCallback(
    (point) => {
      const owner = assemblyRef.current;
      const rootRect = rootRef.current?.getBoundingClientRect();
      if (!owner || !rootRect || rootRect.width <= 0 || rootRect.height <= 0) {
        return false;
      }
      owner.cursor[0] =
        ((point.x - rootRect.left) / rootRect.width) * 2 - 1;
      owner.cursor[1] =
        1 - ((point.y - rootRect.top) / rootRect.height) * 2;
      return true;
    },
    [assemblyRef, rootRef],
  );

  const stopAnimationFrame = useCallback(() => {
    if (animationFrameRef.current !== 0) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = 0;
    }
    lastFrameTimeRef.current = null;
  }, []);

  const ensureAnimationFrame = useCallback(() => {
    if (animationFrameRef.current !== 0) {
      return;
    }
    animationFrameRef.current = requestAnimationFrame((time) => {
      animationFrameRef.current = 0;
      runFrameRef.current?.(time);
    });
  }, []);

  const releasePointerCapture = useCallback(() => {
    const pointerId = pointerIdRef.current;
    const root = rootRef.current;
    pointerIdRef.current = null;
    if (pointerId !== null && root?.hasPointerCapture?.(pointerId)) {
      root.releasePointerCapture(pointerId);
    }
  }, [rootRef]);

  const finalizeCurrentAction = useCallback((owner) => {
    const action = owner?.activeAction;
    if (!action) {
      return false;
    }
    const fullSwipeCountBefore = owner.fullSwipeCount;
    const countedPointerSwipe =
      action.inputOwner === "pointer" && action.contribution > 0;
    finishLotusDocumentSwipe({ owner, action });
    if (owner.fullSwipeCount > fullSwipeCountBefore) {
      setAnnouncement(
        `CV swipe ${Math.min(owner.fullSwipeCount, 3)} of 3 complete`,
      );
    }
    if (countedPointerSwipe) {
      owner.continuousHoldSwipes += 1;
    }
    return true;
  }, []);

  const completeAssembly = useCallback(
    (completedInputOwner) => {
      const owner = assemblyRef.current;
      if (!owner || getLotusDocumentLockedProgress(owner) < 1) {
        return false;
      }
      finalizeCurrentAction(owner);
      virtualSwipeRef.current = null;
      owner.held = false;
      owner.inputOwner = null;
      owner.looseOpacity = 0;
      owner.transientStreamsDormant = true;
      owner.locked = true;
      owner.handoffProgress = owner.handoffProgress ?? 0;
      owner.demandRenderActive = true;
      if (owner.completionCallbackCount === 0) {
        owner.completionCallbackCount = 1;
      }
      releasePointerCapture();
      publishPhase(LOTUS_DOCUMENT_ASSEMBLY_PHASE.DOCUMENT_READY);
      publishVisualState();
      setAnnouncement("CV assembled");
      ensureAnimationFrame();
      if (completedInputOwner === "Space" || completedInputOwner === "Enter") {
        requestAnimationFrame(() => documentRegionRef.current?.focus());
      }
      return true;
    },
    [
      assemblyRef,
      ensureAnimationFrame,
      finalizeCurrentAction,
      publishPhase,
      publishVisualState,
      releasePointerCapture,
    ],
  );

  const beginLooseFade = useCallback(() => {
    const owner = assemblyRef.current;
    if (!owner || owner.locked) {
      return false;
    }
    owner.held = false;
    owner.inputOwner = null;
    owner.cursorInsideActivation = false;
    owner.transientStreamsDormant = owner.looseOpacity <= 0;
    owner.demandRenderActive = owner.looseOpacity > 0;
    if (getLotusDocumentLockedProgress(owner) > 0) {
      setAnnouncement("CV assembly paused; locked fragments preserved");
    }
    publishPhase(
      owner.looseOpacity > 0
        ? LOTUS_DOCUMENT_ASSEMBLY_PHASE.LOOSE_FADING
        : getLotusDocumentLockedProgress(owner) > 0
          ? LOTUS_DOCUMENT_ASSEMBLY_PHASE.PAUSED
          : LOTUS_DOCUMENT_ASSEMBLY_PHASE.READY,
    );
    publishVisualState();
    if (owner.looseOpacity > 0) {
      ensureAnimationFrame();
    }
    return true;
  }, [
    assemblyRef,
    ensureAnimationFrame,
    publishPhase,
    publishVisualState,
  ]);

  runFrameRef.current = (time) => {
    const owner = assemblyRef.current;
    if (!owner || !mountedRef.current) {
      stopAnimationFrame();
      return;
    }
    if (lastFrameTimeRef.current === null) {
      lastFrameTimeRef.current = time;
      ensureAnimationFrame();
      return;
    }
    const rawInterval = Math.max(0, time - lastFrameTimeRef.current);
    lastFrameTimeRef.current = time;
    if (rawInterval > 0) {
      frameIntervalsRef.current.push(rawInterval);
      if (frameIntervalsRef.current.length > 360) {
        frameIntervalsRef.current.shift();
      }
    }
    const deltaSeconds = Math.min(rawInterval / 1000, 0.05);
    let needsFrame = false;

    if (owner.locked) {
      owner.handoffProgress = clampLotusDocumentAssemblyProgress(
        (owner.handoffProgress ?? 0) +
          deltaSeconds /
            LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.pdfCrossfadeSeconds,
      );
      needsFrame = owner.handoffProgress < 1;
    } else {
      const virtual = virtualSwipeRef.current;
      if (virtual) {
        virtual.elapsed += deltaSeconds;
        const progress = clampLotusDocumentAssemblyProgress(
          virtual.elapsed /
            LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.virtualSwipeSeconds,
        );
        const point = {
          x:
            virtual.start.x +
            (virtual.end.x - virtual.start.x) * progress,
          y:
            virtual.start.y +
            (virtual.end.y - virtual.start.y) * progress,
        };
        setCursorFromClientPoint(point);
        owner.cursorInsideActivation = true;
        owner.streamTime += deltaSeconds;
        advanceLotusDocumentSwipe({
          owner,
          action: virtual.action,
          point,
        });
        if (owner.locked) {
          completeAssembly(virtual.inputOwner);
          needsFrame = (owner.handoffProgress ?? 0) < 1;
        } else if (progress >= 1) {
          finalizeCurrentAction(owner);
          virtualSwipeRef.current = null;
          beginLooseFade();
          needsFrame = owner.looseOpacity > 0;
        } else {
          needsFrame = true;
        }
      } else {
        if (owner.held) {
          owner.streamTime += deltaSeconds;
          needsFrame = true;
        } else if (owner.looseOpacity > 0) {
          owner.streamTime += deltaSeconds;
          const fade = advanceLotusLooseFragmentFade({
            opacity: owner.looseOpacity,
            deltaSeconds,
          });
          owner.looseOpacity = fade.opacity;
          owner.transientStreamsDormant = fade.dormant;
          needsFrame = !fade.dormant;
          if (fade.dormant) {
            publishPhase(
              getLotusDocumentLockedProgress(owner) > 0
                ? LOTUS_DOCUMENT_ASSEMBLY_PHASE.PAUSED
                : LOTUS_DOCUMENT_ASSEMBLY_PHASE.READY,
            );
          }
        }
      }
    }

    owner.demandRenderActive = needsFrame;
    publishVisualState();
    if (needsFrame) {
      ensureAnimationFrame();
    } else {
      stopAnimationFrame();
    }
  };

  const startPointerAction = useCallback(
    (owner, point, activationArea) => {
      if (
        owner.activeAction ||
        owner.continuousHoldSwipes >= 3 ||
        !isPointInLotusDocumentActivationArea(point, activationArea)
      ) {
        return null;
      }
      return createLotusDocumentSwipeAction({
        owner,
        start: point,
        activationArea,
        inputOwner: "pointer",
      });
    },
    [],
  );

  const updatePointerPlacement = useCallback(
    (point) => {
      const owner = assemblyRef.current;
      const activationArea = readActivationArea();
      if (!owner || !activationArea || !owner.held || owner.locked) {
        return false;
      }
      setCursorFromClientPoint(point);
      const inside = isPointInLotusDocumentActivationArea(
        point,
        activationArea,
      );
      owner.cursorInsideActivation = inside;
      if (!inside) {
        finalizeCurrentAction(owner);
        publishPhase(LOTUS_DOCUMENT_ASSEMBLY_PHASE.ATTRACTING);
        publishVisualState();
        return false;
      }

      let action = owner.activeAction;
      if (!action) {
        action = startPointerAction(owner, point, activationArea);
        publishPhase(LOTUS_DOCUMENT_ASSEMBLY_PHASE.PLACING);
        publishVisualState();
        return Boolean(action);
      }

      if (action.axis && action.contribution > 0) {
        const axisKey = action.axis;
        action.extremePoint ??= { ...action.current };
        const distanceFromExtreme =
          (point[axisKey] - action.extremePoint[axisKey]) *
          action.direction;
        if (distanceFromExtreme > 0) {
          action.extremePoint = { ...point };
        } else if (
          distanceFromExtreme <
          -LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.reversalThresholdPixels
        ) {
          const turnPoint = { ...action.extremePoint };
          finalizeCurrentAction(owner);
          action = startPointerAction(owner, turnPoint, activationArea);
        }
      }

      if (action) {
        advanceLotusDocumentSwipe({ owner, action, point });
      }
      if (owner.locked) {
        completeAssembly("pointer");
      } else {
        publishPhase(LOTUS_DOCUMENT_ASSEMBLY_PHASE.PLACING);
        publishVisualState();
      }
      return true;
    },
    [
      assemblyRef,
      completeAssembly,
      finalizeCurrentAction,
      publishPhase,
      publishVisualState,
      readActivationArea,
      setCursorFromClientPoint,
      startPointerAction,
    ],
  );

  const releaseInteraction = useCallback(
    (expectedOwner = null) => {
      const owner = assemblyRef.current;
      if (!owner || owner.locked) {
        return false;
      }
      if (expectedOwner && owner.inputOwner !== expectedOwner) {
        return false;
      }
      finalizeCurrentAction(owner);
      virtualSwipeRef.current = null;
      releasePointerCapture();
      return beginLooseFade();
    },
    [
      assemblyRef,
      beginLooseFade,
      finalizeCurrentAction,
      releasePointerCapture,
    ],
  );

  const startVirtualSwipe = useCallback(
    (inputOwner) => {
      const owner = assemblyRef.current;
      const activationArea = readActivationArea();
      if (
        !active ||
        !owner ||
        !activationArea ||
        owner.locked ||
        virtualSwipeRef.current ||
        owner.held
      ) {
        return false;
      }
      const virtual = createLotusVirtualSwipe(owner, activationArea);
      const action = createLotusDocumentSwipeAction({
        owner,
        start: virtual.start,
        activationArea,
        inputOwner,
      });
      owner.inputOwner = inputOwner;
      owner.looseOpacity = 1;
      owner.transientStreamsDormant = false;
      owner.cursorInsideActivation = true;
      owner.demandRenderActive = true;
      setCursorFromClientPoint(virtual.start);
      virtualSwipeRef.current = {
        ...virtual,
        action,
        elapsed: 0,
        inputOwner,
      };
      publishPhase(LOTUS_DOCUMENT_ASSEMBLY_PHASE.KEYBOARD_SWEEPING);
      publishVisualState();
      setAnnouncement("Automatic CV swipe started");
      ensureAnimationFrame();
      return true;
    },
    [
      active,
      assemblyRef,
      ensureAnimationFrame,
      publishPhase,
      publishVisualState,
      readActivationArea,
      setCursorFromClientPoint,
    ],
  );

  const resetForExit = useCallback(() => {
    const owner = assemblyRef.current;
    if (!owner) {
      return false;
    }
    const changed =
      getLotusDocumentLockedProgress(owner) > 0 ||
      owner.looseOpacity > 0 ||
      owner.held ||
      owner.locked;
    stopAnimationFrame();
    releasePointerCapture();
    virtualSwipeRef.current = null;
    pendingKeyRef.current = null;
    Object.assign(owner, createLotusDocumentAssemblyOwner());
    owner.handoffProgress = 0;
    publishVisualState();
    return changed;
  }, [
    assemblyRef,
    publishVisualState,
    releasePointerCapture,
    stopAnimationFrame,
  ]);

  useEffect(() => {
    mountedRef.current = true;
    const owner = assemblyRef.current;
    if (owner) {
      owner.handoffProgress = owner.handoffProgress ?? 0;
      publishPhase(owner.phase);
      publishVisualState();
    }
    return () => {
      mountedRef.current = false;
      stopAnimationFrame();
      releasePointerCapture();
      pendingKeyRef.current = null;
    };
  }, [
    assemblyRef,
    publishPhase,
    publishVisualState,
    releasePointerCapture,
    stopAnimationFrame,
  ]);

  useEffect(() => {
    const root = rootRef.current;
    if (!active || !root) {
      return undefined;
    }
    const handlePointerDown = (event) => {
      const owner = assemblyRef.current;
      if (
        event.button !== 0 ||
        event.isPrimary === false ||
        !owner ||
        owner.locked ||
        event.target?.closest?.("[data-document-assembly-excluded]")
      ) {
        return;
      }
      const point = { x: event.clientX, y: event.clientY };
      pointerIdRef.current = event.pointerId;
      owner.inputOwner = "pointer";
      owner.held = true;
      owner.looseOpacity = 1;
      owner.transientStreamsDormant = false;
      owner.continuousHoldSwipes = 0;
      owner.demandRenderActive = true;
      owner.activeAction = null;
      setCursorFromClientPoint(point);
      const activationArea = readActivationArea();
      owner.cursorInsideActivation = Boolean(
        activationArea &&
          isPointInLotusDocumentActivationArea(point, activationArea),
      );
      if (owner.cursorInsideActivation && activationArea) {
        startPointerAction(owner, point, activationArea);
      }
      root.setPointerCapture?.(event.pointerId);
      publishPhase(LOTUS_DOCUMENT_ASSEMBLY_PHASE.ATTRACTING);
      publishVisualState();
      setAnnouncement("CV fragments attracted to cursor");
      ensureAnimationFrame();
    };
    const handlePointerMove = (event) => {
      if (pointerIdRef.current !== event.pointerId) {
        return;
      }
      updatePointerPlacement({ x: event.clientX, y: event.clientY });
    };
    const finishPointer = (event) => {
      if (
        pointerIdRef.current !== null &&
        event.pointerId !== pointerIdRef.current
      ) {
        return;
      }
      releaseInteraction("pointer");
    };
    const handleLostPointerCapture = (event) => {
      if (
        pointerIdRef.current === null ||
        event.pointerId === pointerIdRef.current
      ) {
        pointerIdRef.current = null;
        releaseInteraction("pointer");
      }
    };
    const handleWindowBlur = () => releaseInteraction();
    const handleVisibility = () => {
      if (document.hidden) {
        releaseInteraction();
        pendingKeyRef.current = null;
      }
    };

    root.addEventListener("pointerdown", handlePointerDown, true);
    root.addEventListener("pointermove", handlePointerMove, true);
    root.addEventListener("pointerup", finishPointer, true);
    root.addEventListener("pointercancel", finishPointer, true);
    root.addEventListener("lostpointercapture", handleLostPointerCapture, true);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      root.removeEventListener("pointerdown", handlePointerDown, true);
      root.removeEventListener("pointermove", handlePointerMove, true);
      root.removeEventListener("pointerup", finishPointer, true);
      root.removeEventListener("pointercancel", finishPointer, true);
      root.removeEventListener(
        "lostpointercapture",
        handleLostPointerCapture,
        true,
      );
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [
    active,
    assemblyRef,
    ensureAnimationFrame,
    publishPhase,
    publishVisualState,
    readActivationArea,
    releaseInteraction,
    rootRef,
    setCursorFromClientPoint,
    startPointerAction,
    updatePointerPlacement,
  ]);

  useEffect(() => {
    if (!runtimeRef || typeof runtimeRef !== "object") {
      return undefined;
    }
    const controller = Object.freeze({
      resetForExit,
      seek(requestedProgress) {
        const owner = assemblyRef.current;
        if (!owner) {
          return null;
        }
        stopAnimationFrame();
        releasePointerCapture();
        const progress = clampLotusDocumentAssemblyProgress(requestedProgress);
        Object.assign(owner, createLotusDocumentAssemblyOwner(progress));
        owner.handoffProgress = progress === 1 ? 1 : 0;
        owner.transientStreamsDormant = true;
        publishPhase(
          progress === 1
            ? LOTUS_DOCUMENT_ASSEMBLY_PHASE.DOCUMENT_READY
            : progress > 0
              ? LOTUS_DOCUMENT_ASSEMBLY_PHASE.PAUSED
              : LOTUS_DOCUMENT_ASSEMBLY_PHASE.READY,
        );
        publishVisualState();
        return progress;
      },
      getState() {
        const owner = assemblyRef.current;
        if (!owner) {
          return null;
        }
        const sortedIntervals = [...frameIntervalsRef.current].sort(
          (left, right) => left - right,
        );
        let consecutiveOverFifty = 0;
        let longestOverFifty = 0;
        frameIntervalsRef.current.forEach((interval) => {
          if (interval > 50) {
            consecutiveOverFifty += 1;
            longestOverFifty = Math.max(
              longestOverFifty,
              consecutiveOverFifty,
            );
          } else {
            consecutiveOverFifty = 0;
          }
        });
        const progress = getLotusDocumentLockedProgress(owner);
        const activationArea = readActivationArea();
        const visibleLoosePerEdge =
          owner.looseOpacity > 0 && !owner.locked
            ? Math.round(2400 * (1 - progress))
            : 0;
        return Object.freeze({
          phase: owner.phase,
          documentAssemblyProgress: progress,
          cohortProgress: Object.freeze([...owner.cohortProgress]),
          inputOwner: owner.inputOwner,
          held: owner.held,
          reversing: false,
          locked: owner.locked,
          looseOpacity: owner.looseOpacity,
          cursor: Object.freeze([...owner.cursor]),
          cursorInsideActivation: owner.cursorInsideActivation,
          transientStreamsDormant: owner.transientStreamsDormant,
          actionCount: owner.actionCount,
          fullSwipeCount: owner.fullSwipeCount,
          keyboardActionCount: owner.keyboardActionCount,
          continuousHoldSwipes: owner.continuousHoldSwipes,
          activeSwipeContribution:
            owner.activeAction?.contribution ?? 0,
          completedSwipeCount: owner.fullSwipeCount,
          visibleLooseEdgeCounts: Object.freeze({
            top: visibleLoosePerEdge,
            right: visibleLoosePerEdge,
            bottom: visibleLoosePerEdge,
            left: visibleLoosePerEdge,
          }),
          maxActionFill:
            LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.actionFillCap,
          pathGeometry: "straight",
          edgeOrigins: Object.freeze([
            "top",
            "right",
            "bottom",
            "left",
          ]),
          activationArea: activationArea
            ? Object.freeze({ ...activationArea })
            : null,
          demandRenderActive: owner.demandRenderActive,
          completionCallbackCount: owner.completionCallbackCount,
          canvasCount:
            rootRef.current?.querySelectorAll("canvas").length ?? 0,
          pdf: Object.freeze({
            path: LOTUS_CV_PDF_PATH,
            loaded: pdfLoadedRef.current,
            visible: owner.locked,
            inert: !owner.locked,
            operable: owner.locked,
            handoffProgress: owner.handoffProgress ?? 0,
          }),
          performance: Object.freeze({
            sampleCount: sortedIntervals.length,
            median: percentile(sortedIntervals, 0.5),
            p95: percentile(sortedIntervals, 0.95),
            worst: sortedIntervals[sortedIntervals.length - 1] ?? 0,
            consecutiveOverFifty: longestOverFifty,
          }),
        });
      },
    });
    runtimeRef.current = controller;
    return () => {
      if (runtimeRef.current === controller) {
        runtimeRef.current = null;
      }
    };
  }, [
    assemblyRef,
    publishPhase,
    publishVisualState,
    readActivationArea,
    releasePointerCapture,
    resetForExit,
    rootRef,
    runtimeRef,
    stopAnimationFrame,
  ]);

  const locked = phase === LOTUS_DOCUMENT_ASSEMBLY_PHASE.DOCUMENT_READY;

  return (
    <div
      ref={artifactRootRef}
      className="lotus-document-assembly"
      data-assembly-phase={phase}
      data-assembly-progress="0.0000"
      data-loose-opacity="0.0000"
      style={{
        "--document-assembly-progress": 0,
        "--document-loose-opacity": 0,
        "--document-handoff-progress": 0,
      }}
    >
      <div className="lotus-document-page-shell" aria-hidden="true">
        <div
          ref={pageOutlineRef}
          className="lotus-document-page-outline"
          data-activation-padding={
            LOTUS_DOCUMENT_ASSEMBLY_DEFAULTS.activationPadding
          }
        />
      </div>

      {!locked ? (
        <div className="lotus-document-hold-shell">
          <button
            ref={controlRef}
            className="lotus-document-hold-control"
            type="button"
            aria-label="Hold and swipe to assemble CV"
            aria-describedby="lotus-document-keyboard-instruction"
            onBlur={() => {
              pendingKeyRef.current = null;
              releaseInteraction();
            }}
            onKeyDown={(event) => {
              if (!isSwipeKey(event.key)) {
                return;
              }
              if (event.key === " ") {
                event.preventDefault();
              }
              if (event.repeat || pendingKeyRef.current !== null) {
                return;
              }
              pendingKeyRef.current = keyboardOwner(event.key);
            }}
            onKeyUp={(event) => {
              if (!isSwipeKey(event.key)) {
                return;
              }
              if (event.key === " ") {
                event.preventDefault();
              }
              const inputOwner = keyboardOwner(event.key);
              if (pendingKeyRef.current !== inputOwner) {
                return;
              }
              pendingKeyRef.current = null;
              startVirtualSwipe(inputOwner);
            }}
          >
            <span>Hold and swipe to assemble CV</span>
            <small id="lotus-document-keyboard-instruction">
              Move through the page field. Keyboard: press Space or Enter
              three times.
            </small>
          </button>
        </div>
      ) : null}

      {locked ? (
        <div
          className="lotus-cv-controls"
          data-document-assembly-excluded="true"
        >
          <a
            href={LOTUS_CV_PDF_PATH}
            target="_blank"
            rel="noreferrer"
            data-document-assembly-excluded="true"
          >
            Open PDF
          </a>
          <a
            href={LOTUS_CV_PDF_PATH}
            download
            data-document-assembly-excluded="true"
          >
            Download CV
          </a>
        </div>
      ) : null}

      <section
        ref={documentRegionRef}
        className="lotus-cv-region"
        aria-label="Nguyen Trung Kien CV"
        aria-hidden={locked ? undefined : true}
        inert={locked ? undefined : true}
        tabIndex={locked ? -1 : undefined}
        data-document-assembly-excluded="true"
      >
        <iframe
          className="lotus-cv-reader"
          src={`${LOTUS_CV_PDF_PATH}#view=FitH`}
          title="Nguyen Trung Kien CV PDF"
          aria-hidden={locked ? undefined : true}
          tabIndex={locked ? 0 : -1}
          data-document-assembly-excluded="true"
          onLoad={() => setPdfLoaded(true)}
        />
      </section>

      <p
        className="visually-hidden"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </p>
    </div>
  );
}

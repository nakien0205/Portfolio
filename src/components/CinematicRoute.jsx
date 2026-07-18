import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { DARK_POOL_PHASE } from "../darkPoolRuntime.js";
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
  };
}

export function canActivateDarkPool(phase, sceneReady) {
  return phase === DARK_POOL_PHASE.DORMANT && sceneReady === true;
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
  const mountedRef = useRef(false);
  const [phase, setPhase] = useState(DARK_POOL_PHASE.DORMANT);
  const [sceneReady, setSceneReady] = useState(false);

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

  const { contextSafe } = useGSAP(
    () => {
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
        cueTimelineRef.current = null;
        openingTimelineRef.current = null;
      };
    },
    { scope: rootRef },
  );

  const activateLotus = contextSafe(() => {
    const motion = motionRef.current;

    if (!canActivateDarkPool(motion.phase, sceneReady)) {
      return false;
    }

    motion.phase = DARK_POOL_PHASE.OPENING;
    setPhase(DARK_POOL_PHASE.OPENING);
    cueTimelineRef.current?.kill();
    cueTimelineRef.current = null;

    const openingTimeline = gsap.timeline({
      defaults: { ease: "power2.inOut" },
      onUpdate: wakeScene,
      onComplete: () => {
        motion.phase = DARK_POOL_PHASE.HUB_HANDOFF;
        if (mountedRef.current) {
          setPhase(DARK_POOL_PHASE.HUB_HANDOFF);
        }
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
  });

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
    resetTransientIntent();
  }, [resetTransientIntent]);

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

  const operable = canActivateDarkPool(phase, sceneReady);
  const controlState = operable
    ? "Lotus ready to open"
    : phase === DARK_POOL_PHASE.OPENING
      ? "Lotus opening"
      : "Lotus open";

  return (
    <main
      ref={rootRef}
      className="cinematic-route"
      data-cinematic-phase={phase}
      data-scene-ready={sceneReady ? "true" : "false"}
    >
      <h1 className="visually-hidden">Lotus experience</h1>

      <nav className="cinematic-utility" aria-label="Cinematic utility">
        <a href="#evidence" onClick={handleEvidenceClick}>
          Evidence
        </a>
      </nav>

      <section
        ref={stageRef}
        className="dark-pool-stage"
        aria-label="Lotus scene"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
      >
        <Suspense fallback={null}>
          <DarkPoolScene
            invalidateRef={invalidateRef}
            motionRef={motionRef}
            onActivate={activateLotus}
            onHoverChange={handleHoverChange}
            onReady={handleSceneReady}
            onRuntimeFailure={handleRuntimeFailure}
          />
        </Suspense>
      </section>

      <div className="cinematic-semantic-layer">
        <button
          className="cinematic-lotus-control"
          type="button"
          aria-label="Open the lotus"
          aria-describedby="cinematic-lotus-status"
          disabled={!operable}
          onClick={activateLotus}
          onFocus={() => handleFocusChange(true)}
          onBlur={() => handleFocusChange(false)}
        >
          Open the lotus
        </button>
        <span id="cinematic-lotus-status" className="visually-hidden">
          {controlState}
        </span>
      </div>
    </main>
  );
}

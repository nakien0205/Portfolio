import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  FROG_RETURN,
  JOURNEY_TIMING,
  LAUNCH_DURATION,
  ROCKET_PHASE,
  SUN_DIVE,
  VOYAGE_TIMING,
  canContinueVoyage,
  canDiveIntoSun,
  canLaunchRocket,
  canLookAtRocket,
  canReturnToPond,
  canStartVoyage,
  createJourneyMotionState,
  getCameraShot,
  isSpaceShot,
} from "../rocketJourney.js";
import { getVoyageStop } from "../data/voyageStops.js";
import "../cinematic.css";

// Desktop cinematic route: the night pond, then the rocket journey.
// Spec: _bmad-output/implementation-artifacts/rocket-launch/00-spec.md

const DarkPoolScene = lazy(() => import("./DarkPoolScene.jsx"));

gsap.registerPlugin(useGSAP);

export { ROCKET_PHASE, createJourneyMotionState };

// The frog's croak at the end of the sun dive (pass 10). Credit is in the
// Evidence Index footer. A missing or blocked file just means silence.
const CROAK_SOURCE = `${import.meta.env?.BASE_URL ?? "/"}assets/frog-croak.mp3`;
const CROAK_VOLUME = 0.7;

const STABLE_PHASES = new Set([
  ROCKET_PHASE.POND,
  ROCKET_PHASE.ROCKET_READY,
  ROCKET_PHASE.CRUISE,
  ROCKET_PHASE.AT_STOP,
]);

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
  const motionRef = useRef(createJourneyMotionState());
  const timelineRef = useRef(null);
  const resumeOnVisibleRef = useRef(false);
  const mountedRef = useRef(false);
  const focusOnStableRef = useRef(false);
  const primaryControlRef = useRef(null);
  const backControlRef = useRef(null);
  const fadeRef = useRef(null);
  const panelRef = useRef(null);
  const panelHeadingRef = useRef(null);
  const croakRef = useRef(null);
  const soundOnRef = useRef(true);
  const [phase, setPhase] = useState(ROCKET_PHASE.POND);
  const [stop, setStop] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [hoverTarget, setHoverTarget] = useState(null);
  const [soundOn, setSoundOn] = useState(true);

  const wakeScene = useCallback(() => {
    invalidateRef.current?.();
  }, []);

  const setJourneyPhase = useCallback(
    (nextPhase) => {
      motionRef.current.phase = nextPhase;
      if (mountedRef.current) {
        setPhase(nextPhase);
      }
      wakeScene();
    },
    [wakeScene],
  );

  const resetPointer = useCallback(() => {
    const motion = motionRef.current;
    motion.pointerX = 0;
    motion.pointerY = 0;
    motion.pointerActive = 0;
    wakeScene();
  }, [wakeScene]);

  const handleHoverChange = useCallback(
    (target) => {
      const motion = motionRef.current;
      motion.reflectionHover = target === "reflection" ? 1 : 0;
      motion.rocketHover = target === "rocket" ? 1 : 0;
      if (mountedRef.current) {
        setHoverTarget(target);
      }
      wakeScene();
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
      croakRef.current?.pause();
      croakRef.current = null;
    };
  }, []);

  const { contextSafe } = useGSAP(
    () => {
      const handleVisibility = () => {
        if (document.hidden) {
          resumeOnVisibleRef.current =
            timelineRef.current?.paused() === false;
          timelineRef.current?.pause();
          resetPointer();
        } else if (resumeOnVisibleRef.current) {
          resumeOnVisibleRef.current = false;
          timelineRef.current?.play();
          wakeScene();
        }
      };

      document.addEventListener("visibilitychange", handleVisibility);
      window.addEventListener("blur", resetPointer);

      return () => {
        document.removeEventListener("visibilitychange", handleVisibility);
        window.removeEventListener("blur", resetPointer);
        timelineRef.current?.kill();
        timelineRef.current = null;
      };
    },
    { scope: rootRef },
  );

  // The letterbox bars are DOM; GSAP drives one CSS variable for both. The
  // pond's vignette darkens the corners, where the sun sits in the space
  // shots, so it cuts off with the cut to the orbit shot.
  const applyLetterbox = useCallback(() => {
    const motion = motionRef.current;
    const root = rootRef.current;
    if (!root) {
      return;
    }
    root.style.setProperty("--letterbox", motion.letterbox.toFixed(4));
    root.style.setProperty(
      "--vignette",
      isSpaceShot(getCameraShot(motion.launchClock)) ? "0" : "1",
    );
  }, []);

  const runTimeline = useCallback(
    (build, onComplete) => {
      timelineRef.current?.kill();
      const timeline = gsap.timeline({
        onUpdate: () => {
          wakeScene();
          applyLetterbox();
        },
        onComplete: () => {
          if (timelineRef.current === timeline) {
            timelineRef.current = null;
          }
          onComplete();
        },
      });
      build(timeline);
      timelineRef.current = timeline;
    },
    [applyLetterbox, wakeScene],
  );

  const lookAtRocket = contextSafe(({ fromKeyboard = false } = {}) => {
    const motion = motionRef.current;
    if (!canLookAtRocket(motion.phase, sceneReady)) {
      return false;
    }

    resetPointer();
    handleHoverChange(null);
    focusOnStableRef.current = fromKeyboard;
    setJourneyPhase(ROCKET_PHASE.TO_ROCKET);
    runTimeline(
      (timeline) =>
        timeline
          .to(
            motion,
            {
              toRocket: 1,
              duration: JOURNEY_TIMING.toRocket,
              ease: "power2.inOut",
            },
            0,
          )
          // The film starts: bars close in while the camera cranes down.
          .to(
            motion,
            {
              letterbox: 1,
              duration: JOURNEY_TIMING.letterboxIn,
              ease: "power2.inOut",
            },
            0.35,
          ),
      () => setJourneyPhase(ROCKET_PHASE.ROCKET_READY),
    );
    return true;
  });

  const launchRocket = contextSafe(({ fromKeyboard = false } = {}) => {
    const motion = motionRef.current;
    if (!canLaunchRocket(motion.phase)) {
      return false;
    }

    handleHoverChange(null);
    focusOnStableRef.current = fromKeyboard;
    setJourneyPhase(ROCKET_PHASE.LAUNCHING);
    runTimeline(
      (timeline) =>
        timeline
          // Drives the broadcast cuts (see getCameraShot).
          .to(
            motion,
            { launchClock: LAUNCH_DURATION, duration: LAUNCH_DURATION, ease: "none" },
            0,
          )
          // Ignition: flame, smoke, shake, arm swings back.
          .to(
            motion,
            {
              ignition: 1,
              duration: JOURNEY_TIMING.ignition,
              ease: "power1.in",
            },
            0,
          )
          // Lift-off: progress is linear; the altitude curve accelerates.
          .to(
            motion,
            { lift: 1, duration: JOURNEY_TIMING.lift, ease: "none" },
            JOURNEY_TIMING.ignition,
          )
          .to(
            motion,
            {
              speedLines: 1,
              duration: JOURNEY_TIMING.speedLines,
              ease: "sine.inOut",
            },
            JOURNEY_TIMING.speedLinesStart,
          )
          .to(
            motion,
            {
              separation: 1,
              duration: JOURNEY_TIMING.separation,
              ease: "power1.in",
            },
            JOURNEY_TIMING.separationStart,
          )
          // The bars slide off once the sideways shot has landed.
          .to(
            motion,
            {
              letterbox: 0,
              duration: JOURNEY_TIMING.barsOut,
              ease: "power2.inOut",
            },
            JOURNEY_TIMING.sidewaysShotStart + JOURNEY_TIMING.barsOutDelay,
          ),
      () => setJourneyPhase(ROCKET_PHASE.CRUISE),
    );
    return true;
  });

  const showStop = useCallback((nextStop) => {
    motionRef.current.stop = nextStop;
    if (mountedRef.current) {
      setStop(nextStop);
    }
  }, []);

  // The flyby: the panel (if open) fades out, the rocket travels to the next
  // stop, and the stop's panel fades in on arrival (see the effect below).
  const travelToStop = contextSafe((target, fromKeyboard) => {
    const motion = motionRef.current;
    handleHoverChange(null);
    focusOnStableRef.current = fromKeyboard;
    setJourneyPhase(ROCKET_PHASE.VOYAGING);
    runTimeline(
      (timeline) => {
        if (panelRef.current) {
          timeline.to(panelRef.current, {
            autoAlpha: 0,
            x: -12,
            duration: VOYAGE_TIMING.panelOut,
            ease: "power1.in",
          });
        }
        timeline.call(() => showStop(0)).to(motion, {
          voyage: target,
          duration: VOYAGE_TIMING.travel,
          ease: "power2.inOut",
        });
      },
      () => {
        showStop(target);
        setJourneyPhase(ROCKET_PHASE.AT_STOP);
      },
    );
    return true;
  });

  const startVoyage = contextSafe(({ fromKeyboard = false } = {}) => {
    if (!canStartVoyage(motionRef.current.phase)) {
      return false;
    }
    return travelToStop(1, fromKeyboard);
  });

  const continueVoyage = contextSafe(({ fromKeyboard = false } = {}) => {
    const motion = motionRef.current;
    if (!canContinueVoyage(motion.phase, motion.stop)) {
      return false;
    }
    return travelToStop(motion.stop + 1, fromKeyboard);
  });

  const returnToPond = contextSafe(({ fromKeyboard = false } = {}) => {
    const motion = motionRef.current;
    if (!canReturnToPond(motion.phase)) {
      return false;
    }

    handleHoverChange(null);
    focusOnStableRef.current = fromKeyboard;

    if (motion.phase === ROCKET_PHASE.ROCKET_READY) {
      setJourneyPhase(ROCKET_PHASE.RETURNING);
      runTimeline(
        (timeline) =>
          timeline
            .to(
              motion,
              {
                toRocket: 0,
                duration: JOURNEY_TIMING.returnToPond,
                ease: "power2.inOut",
              },
              0,
            )
            .to(
              motion,
              { letterbox: 0, duration: 1.1, ease: "power2.inOut" },
              JOURNEY_TIMING.returnToPond - 1.3,
            ),
        () => setJourneyPhase(ROCKET_PHASE.POND),
      );
      return true;
    }

    // After launch: fade to dark, reset the journey, fade the pond back in.
    const fade = fadeRef.current;
    setJourneyPhase(ROCKET_PHASE.RETURNING);
    runTimeline(
      (timeline) =>
        timeline
          .to([fade, panelRef.current].filter(Boolean), {
            opacity: (index) => (index === 0 ? 1 : 0),
            duration: 0.4,
            ease: "power1.in",
          })
          .call(() => {
            motion.toRocket = 0;
            motion.ignition = 0;
            motion.lift = 0;
            motion.separation = 0;
            motion.speedLines = 0;
            motion.launchClock = 0;
            motion.voyage = 0;
            motion.dive = 0;
            motion.letterbox = 0;
            showStop(0);
            motion.snapSequence += 1;
            applyLetterbox();
            wakeScene();
          })
          .to(fade, { opacity: 0, duration: 0.7, ease: "power1.out" }, "+=0.12"),
      () => setJourneyPhase(ROCKET_PHASE.POND),
    );
    return true;
  });

  // The audio element is made on the click that starts the dive, so the
  // browser counts the later croak as part of that interaction.
  const primeCroak = useCallback(() => {
    if (croakRef.current || typeof Audio === "undefined") {
      return;
    }
    const croak = new Audio(CROAK_SOURCE);
    croak.preload = "auto";
    croak.volume = CROAK_VOLUME;
    croakRef.current = croak;
  }, []);

  const playCroak = useCallback(() => {
    const croak = croakRef.current;
    if (!croak || !soundOnRef.current) {
      return;
    }
    croak.currentTime = 0;
    croak.play()?.catch(() => {});
  }, []);

  const toggleSound = useCallback(() => {
    const next = !soundOnRef.current;
    soundOnRef.current = next;
    if (!next) {
      croakRef.current?.pause();
    }
    setSoundOn(next);
  }, []);

  // Pass 10: the rocket races into the sun, the sun fills the frame, the
  // picture fades to black, and the camera pulls out of the frog's eye while
  // the frog croaks, then cranes back up to the pond.
  const diveIntoSun = contextSafe(({ fromKeyboard = false } = {}) => {
    const motion = motionRef.current;
    if (!canDiveIntoSun(motion.phase, motion.stop)) {
      return false;
    }

    handleHoverChange(null);
    focusOnStableRef.current = fromKeyboard;
    primeCroak();
    setJourneyPhase(ROCKET_PHASE.SUN_DIVE);
    const fade = fadeRef.current;
    const black = SUN_DIVE.fadeStart + SUN_DIVE.fade;
    const frogStart = black + SUN_DIVE.blackHold;
    runTimeline(
      (timeline) => {
        if (panelRef.current) {
          timeline.to(
            panelRef.current,
            { autoAlpha: 0, duration: VOYAGE_TIMING.panelOut, ease: "power1.in" },
            0,
          );
        }
        timeline
          .to(motion, { dive: 1, duration: SUN_DIVE.duration, ease: "power2.in" }, 0)
          .to(fade, { opacity: 1, duration: SUN_DIVE.fade, ease: "power1.in" }, SUN_DIVE.fadeStart)
          // In the dark: put the journey back on the pad and the camera in
          // the frog's eye.
          .call(
            () => {
              motion.toRocket = 0;
              motion.ignition = 0;
              motion.lift = 0;
              motion.separation = 0;
              motion.speedLines = 0;
              motion.launchClock = 0;
              motion.voyage = 0;
              motion.dive = 0;
              motion.letterbox = 0;
              motion.frogFacing = 1;
              motion.frogReturn = 1e-6;
              showStop(0);
              motion.snapSequence += 1;
              setJourneyPhase(ROCKET_PHASE.FROG_RETURN);
              applyLetterbox();
              wakeScene();
            },
            null,
            black,
          )
          .to(fade, { opacity: 0, duration: FROG_RETURN.fadeIn, ease: "power1.out" }, frogStart)
          .to(
            motion,
            { frogReturn: 1, duration: FROG_RETURN.duration, ease: "none" },
            frogStart,
          )
          .call(
            () => {
              motion.frogCroakSequence += 1;
              playCroak();
            },
            null,
            frogStart + FROG_RETURN.croakAt * FROG_RETURN.duration,
          );
      },
      () => {
        motion.frogReturn = 0;
        motion.frogFacing = 0;
        setJourneyPhase(ROCKET_PHASE.POND);
      },
    );
    return true;
  });

  useEffect(() => {
    if (!canReturnToPond(phase)) {
      return undefined;
    }
    const handleKeyDown = (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) {
        return;
      }
      if (returnToPond({ fromKeyboard: true })) {
        event.preventDefault();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [phase, returnToPond]);

  // A stop's panel fades in on arrival.
  useGSAP(
    () => {
      if (phase !== ROCKET_PHASE.AT_STOP || !panelRef.current) {
        return;
      }
      gsap.fromTo(
        panelRef.current,
        { autoAlpha: 0, x: 16 },
        { autoAlpha: 1, x: 0, duration: VOYAGE_TIMING.panelIn, ease: "power2.out" },
      );
    },
    { dependencies: [phase, stop], scope: rootRef },
  );

  // Keyboard users keep their place: focus the new phase's main control.
  useEffect(() => {
    if (!STABLE_PHASES.has(phase) || !focusOnStableRef.current) {
      return;
    }
    focusOnStableRef.current = false;
    (phase === ROCKET_PHASE.AT_STOP
      ? panelHeadingRef.current
      : primaryControlRef.current
    )?.focus();
  }, [phase]);

  const handlePointerMove = useCallback(
    (event) => {
      const bounds = boundsRef.current;
      if (!bounds || motionRef.current.phase !== ROCKET_PHASE.POND) {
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
    [wakeScene],
  );

  const handleSceneReady = useCallback(() => {
    if (mountedRef.current) {
      setSceneReady(true);
      wakeScene();
    }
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
      onExitToEvidence(event.currentTarget.getAttribute("href") || "#evidence");
    },
    [onExitToEvidence],
  );

  const returnable = canReturnToPond(phase);
  const stopContent = stop > 0 ? getVoyageStop(stop) : null;
  const nextStop = stop > 0 ? getVoyageStop(stop + 1) : null;
  const sunStop = stop > 0 && !nextStop;

  return (
    <main
      ref={rootRef}
      className="cinematic-route"
      data-cinematic-phase={phase}
      data-hover-target={hoverTarget ?? undefined}
      data-scene-ready={sceneReady ? "true" : "false"}
    >
      <h1 className="visually-hidden">Night pond</h1>

      <nav
        className="cinematic-utility"
        aria-label="Cinematic utility"
        onPointerEnter={resetPointer}
      >
        {returnable ? (
          <button
            ref={backControlRef}
            className="cinematic-utility-button"
            type="button"
            onClick={(event) => returnToPond({ fromKeyboard: event.detail === 0 })}
          >
            Back to the pond
          </button>
        ) : null}
        <button
          className="cinematic-utility-button"
          type="button"
          aria-label="Sound"
          aria-pressed={soundOn}
          onClick={toggleSound}
        >
          Sound: {soundOn ? "on" : "off"}
        </button>
        <a href="#evidence" onClick={handleEvidenceClick}>
          Evidence
        </a>
      </nav>

      <section
        ref={stageRef}
        className="dark-pool-stage"
        aria-label="Night pond scene"
        onPointerMoveCapture={handlePointerMove}
        onPointerLeave={resetPointer}
        onPointerCancel={resetPointer}
      >
        <Suspense fallback={null}>
          <DarkPoolScene
            invalidateRef={invalidateRef}
            motionRef={motionRef}
            onHoverChange={handleHoverChange}
            onLaunch={launchRocket}
            onLookAtRocket={lookAtRocket}
            onReady={handleSceneReady}
            onRuntimeFailure={handleRuntimeFailure}
            onStartVoyage={startVoyage}
            onDiveIntoSun={diveIntoSun}
          />
        </Suspense>
      </section>

      <div className="cinematic-letterbox cinematic-letterbox--top" aria-hidden="true" />
      <div className="cinematic-letterbox cinematic-letterbox--bottom" aria-hidden="true" />
      <div ref={fadeRef} className="cinematic-fade" aria-hidden="true" />

      <div className="cinematic-semantic-layer">
        {phase === ROCKET_PHASE.POND || phase === ROCKET_PHASE.RETURNING ? (
          <button
            ref={primaryControlRef}
            className="cinematic-scene-control"
            type="button"
            disabled={!canLookAtRocket(phase, sceneReady)}
            onClick={(event) => lookAtRocket({ fromKeyboard: event.detail === 0 })}
          >
            Look at the rocket
          </button>
        ) : null}
        {phase === ROCKET_PHASE.ROCKET_READY ? (
          <button
            ref={primaryControlRef}
            className="cinematic-scene-control"
            type="button"
            onClick={(event) => launchRocket({ fromKeyboard: event.detail === 0 })}
          >
            Launch the rocket
          </button>
        ) : null}
        {phase === ROCKET_PHASE.CRUISE ? (
          <button
            ref={primaryControlRef}
            className="cinematic-scene-control"
            type="button"
            onClick={(event) => startVoyage({ fromKeyboard: event.detail === 0 })}
          >
            Continue to the planets
          </button>
        ) : null}
      </div>

      {stopContent ? (
        <aside
          ref={panelRef}
          className="voyage-panel"
          data-kind={stopContent.kind}
          aria-labelledby="voyage-panel-title"
          onPointerEnter={resetPointer}
        >
          <p className="voyage-panel-planet">{stopContent.planet}</p>
          <h2 ref={panelHeadingRef} id="voyage-panel-title" tabIndex={-1}>
            {stopContent.title}
          </h2>
          <p className="voyage-panel-descriptor">{stopContent.descriptor}</p>
          {stopContent.body ? <p className="voyage-panel-body">{stopContent.body}</p> : null}
          {stopContent.note ? <p className="voyage-panel-note">{stopContent.note}</p> : null}
          <ul className="voyage-panel-links">
            {stopContent.repository ? (
              <li>
                <a href={stopContent.repository.href} target="_blank" rel="noreferrer">
                  {stopContent.repository.label}
                </a>
              </li>
            ) : null}
            {(stopContent.links ?? []).map((link) => (
              <li key={link.id}>
                <a
                  href={link.href}
                  {...(link.type === "email" ? {} : { target: "_blank", rel: "noreferrer" })}
                >
                  {link.label}
                </a>
              </li>
            ))}
            {stopContent.evidenceHash ? (
              <li>
                <a href={stopContent.evidenceHash} onClick={handleEvidenceClick}>
                  {stopContent.kind === "project" ? "Evidence record" : "Evidence index"}
                </a>
              </li>
            ) : null}
          </ul>
          {nextStop ? (
            <button
              className="voyage-panel-next"
              type="button"
              disabled={!canContinueVoyage(phase, stop)}
              onClick={(event) => continueVoyage({ fromKeyboard: event.detail === 0 })}
            >
              Next: {nextStop.planet}
            </button>
          ) : null}
          {sunStop ? (
            <button
              className="voyage-panel-next"
              type="button"
              disabled={!canDiveIntoSun(phase, stop)}
              onClick={(event) => diveIntoSun({ fromKeyboard: event.detail === 0 })}
            >
              Fly into the sun
            </button>
          ) : null}
        </aside>
      ) : null}
    </main>
  );
}

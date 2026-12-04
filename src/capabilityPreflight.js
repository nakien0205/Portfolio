export const CAPABILITY_SIGNAL = Object.freeze({
  PASS: "pass",
  BYPASS: "bypass",
  UNKNOWN: "unknown",
});

export const CAPABILITY_RESULT = Object.freeze({
  EVIDENCE_INDEX: "evidence-index",
  CINEMATIC_DARK_POOL: "cinematic-dark-pool",
});

export const CAPABILITY_REASON = Object.freeze({
  EXPLICIT_EVIDENCE: "explicit-evidence",
  REDUCED_MOTION: "reduced-motion",
  TOUCH_OR_NO_FINE_POINTER: "touch-or-no-fine-pointer",
  NARROW_VIEWPORT: "narrow-viewport",
  WEBGL_UNAVAILABLE: "webgl-unavailable",
  RUNTIME_CONSTRAINED: "runtime-constrained",
  CAPABILITY_UNCERTAIN: "capability-uncertain",
  CINEMATIC_ELIGIBLE: "cinematic-eligible",
});

const REQUIRED_SIGNAL_KEYS = Object.freeze([
  "motion",
  "input",
  "viewport",
  "webgl",
  "runtime",
  "certainty",
]);

function createDecision(result, reason) {
  return Object.freeze({ result, reason });
}

function evidenceDecision(reason) {
  return createDecision(CAPABILITY_RESULT.EVIDENCE_INDEX, reason);
}

const UNCERTAIN_DECISION = evidenceDecision(
  CAPABILITY_REASON.CAPABILITY_UNCERTAIN,
);

export function resolveCapabilityPreflight(signals) {
  try {
    if (signals?.explicitEvidenceIntent === true) {
      return evidenceDecision(CAPABILITY_REASON.EXPLICIT_EVIDENCE);
    }

    if (signals?.motion === CAPABILITY_SIGNAL.BYPASS) {
      return evidenceDecision(CAPABILITY_REASON.REDUCED_MOTION);
    }

    if (signals?.input === CAPABILITY_SIGNAL.BYPASS) {
      return evidenceDecision(CAPABILITY_REASON.TOUCH_OR_NO_FINE_POINTER);
    }

    if (signals?.viewport === CAPABILITY_SIGNAL.BYPASS) {
      return evidenceDecision(CAPABILITY_REASON.NARROW_VIEWPORT);
    }

    if (signals?.webgl === CAPABILITY_SIGNAL.BYPASS) {
      return evidenceDecision(CAPABILITY_REASON.WEBGL_UNAVAILABLE);
    }

    if (signals?.runtime === CAPABILITY_SIGNAL.BYPASS) {
      return evidenceDecision(CAPABILITY_REASON.RUNTIME_CONSTRAINED);
    }

    const allSignalsPass =
      signals?.explicitEvidenceIntent === false &&
      REQUIRED_SIGNAL_KEYS.every(
        (key) => signals?.[key] === CAPABILITY_SIGNAL.PASS,
      );

    return allSignalsPass
      ? createDecision(
          CAPABILITY_RESULT.CINEMATIC_DARK_POOL,
          CAPABILITY_REASON.CINEMATIC_ELIGIBLE,
        )
      : UNCERTAIN_DECISION;
  } catch {
    return UNCERTAIN_DECISION;
  }
}

function readMediaSignal(targetWindow, query, matchResult, noMatchResult) {
  try {
    if (typeof targetWindow?.matchMedia !== "function") {
      return CAPABILITY_SIGNAL.UNKNOWN;
    }

    return targetWindow.matchMedia(query).matches
      ? matchResult
      : noMatchResult;
  } catch {
    return CAPABILITY_SIGNAL.UNKNOWN;
  }
}

// Admission rules approved on 2026-12-04: a Full HD monitor (physical
// pixels), a browser window large enough to frame the scene, WebGL 2, and
// at least 4 CPU cores and, where the browser reports it, 4 GB of memory.
export const CINEMATIC_ADMISSION = Object.freeze({
  screenLongSide: 1920,
  screenShortSide: 1080,
  windowWidth: 1280,
  windowHeight: 720,
  cpuCores: 4,
  memoryGb: 4,
});

function isPositiveNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function readViewportSignal(targetWindow) {
  try {
    const screen = targetWindow?.screen;
    const pixelRatio = isPositiveNumber(targetWindow?.devicePixelRatio)
      ? targetWindow.devicePixelRatio
      : 1;
    const values = [
      screen?.width,
      screen?.height,
      targetWindow?.innerWidth,
      targetWindow?.innerHeight,
    ];

    if (!values.every(isPositiveNumber)) {
      return CAPABILITY_SIGNAL.UNKNOWN;
    }

    const physicalWidth = Math.round(screen.width * pixelRatio);
    const physicalHeight = Math.round(screen.height * pixelRatio);
    const fullHdScreen =
      Math.max(physicalWidth, physicalHeight) >=
        CINEMATIC_ADMISSION.screenLongSide &&
      Math.min(physicalWidth, physicalHeight) >=
        CINEMATIC_ADMISSION.screenShortSide;
    const largeWindow =
      targetWindow.innerWidth >= CINEMATIC_ADMISSION.windowWidth &&
      targetWindow.innerHeight >= CINEMATIC_ADMISSION.windowHeight;

    return fullHdScreen && largeWindow
      ? CAPABILITY_SIGNAL.PASS
      : CAPABILITY_SIGNAL.BYPASS;
  } catch {
    return CAPABILITY_SIGNAL.UNKNOWN;
  }
}

export function readWebglSignal(targetWindow) {
  try {
    const createElement = targetWindow?.document?.createElement;

    if (typeof createElement !== "function") {
      return CAPABILITY_SIGNAL.UNKNOWN;
    }

    const canvas = targetWindow.document.createElement("canvas");
    const context = canvas?.getContext?.("webgl2");

    if (!context) {
      return CAPABILITY_SIGNAL.BYPASS;
    }

    // Release the probe context so the scene's own canvas is not counted
    // against the browser's live-context limit.
    context.getExtension?.("WEBGL_lose_context")?.loseContext();
    return CAPABILITY_SIGNAL.PASS;
  } catch {
    return CAPABILITY_SIGNAL.UNKNOWN;
  }
}

export function readRuntimeSignal(targetWindow) {
  try {
    const navigator = targetWindow?.navigator;
    const cores = navigator?.hardwareConcurrency;
    const memory = navigator?.deviceMemory;

    if (!isPositiveNumber(cores)) {
      return CAPABILITY_SIGNAL.UNKNOWN;
    }

    if (cores < CINEMATIC_ADMISSION.cpuCores) {
      return CAPABILITY_SIGNAL.BYPASS;
    }

    // Only Chromium reports deviceMemory; elsewhere the core count decides.
    if (isPositiveNumber(memory) && memory < CINEMATIC_ADMISSION.memoryGb) {
      return CAPABILITY_SIGNAL.BYPASS;
    }

    return CAPABILITY_SIGNAL.PASS;
  } catch {
    return CAPABILITY_SIGNAL.UNKNOWN;
  }
}

export function readProductionCapabilitySignals(
  targetWindow,
  explicitEvidenceIntent,
) {
  const viewport = readViewportSignal(targetWindow);
  const webgl = readWebglSignal(targetWindow);
  const runtime = readRuntimeSignal(targetWindow);
  const certainty = [viewport, webgl, runtime].every(
    (signal) => signal !== CAPABILITY_SIGNAL.UNKNOWN,
  )
    ? CAPABILITY_SIGNAL.PASS
    : CAPABILITY_SIGNAL.UNKNOWN;

  return Object.freeze({
    explicitEvidenceIntent,
    motion: readMediaSignal(
      targetWindow,
      "(prefers-reduced-motion: reduce)",
      CAPABILITY_SIGNAL.BYPASS,
      CAPABILITY_SIGNAL.PASS,
    ),
    input: readMediaSignal(
      targetWindow,
      "(pointer: fine)",
      CAPABILITY_SIGNAL.PASS,
      CAPABILITY_SIGNAL.BYPASS,
    ),
    viewport,
    webgl,
    runtime,
    certainty,
  });
}

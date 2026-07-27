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

export function readProductionCapabilitySignals(
  targetWindow,
  explicitEvidenceIntent,
) {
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
    viewport: CAPABILITY_SIGNAL.UNKNOWN,
    webgl: CAPABILITY_SIGNAL.UNKNOWN,
    runtime: CAPABILITY_SIGNAL.UNKNOWN,
    certainty: CAPABILITY_SIGNAL.UNKNOWN,
  });
}

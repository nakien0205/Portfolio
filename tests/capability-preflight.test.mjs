import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  CAPABILITY_REASON,
  CAPABILITY_RESULT,
  CAPABILITY_SIGNAL,
  readProductionCapabilitySignals,
  resolveCapabilityPreflight,
} from "../src/capabilityPreflight.js";

const fullyEligibleSignals = Object.freeze({
  explicitEvidenceIntent: false,
  motion: CAPABILITY_SIGNAL.PASS,
  input: CAPABILITY_SIGNAL.PASS,
  viewport: CAPABILITY_SIGNAL.PASS,
  webgl: CAPABILITY_SIGNAL.PASS,
  runtime: CAPABILITY_SIGNAL.PASS,
  certainty: CAPABILITY_SIGNAL.PASS,
});

const evidenceCases = [
  {
    name: "explicit evidence intent",
    override: { explicitEvidenceIntent: true },
    reason: CAPABILITY_REASON.EXPLICIT_EVIDENCE,
  },
  {
    name: "reduced motion",
    override: { motion: CAPABILITY_SIGNAL.BYPASS },
    reason: CAPABILITY_REASON.REDUCED_MOTION,
  },
  {
    name: "touch-first or no fine pointer",
    override: { input: CAPABILITY_SIGNAL.BYPASS },
    reason: CAPABILITY_REASON.TOUCH_OR_NO_FINE_POINTER,
  },
  {
    name: "narrow viewport",
    override: { viewport: CAPABILITY_SIGNAL.BYPASS },
    reason: CAPABILITY_REASON.NARROW_VIEWPORT,
  },
  {
    name: "failed WebGL",
    override: { webgl: CAPABILITY_SIGNAL.BYPASS },
    reason: CAPABILITY_REASON.WEBGL_UNAVAILABLE,
  },
  {
    name: "constrained runtime",
    override: { runtime: CAPABILITY_SIGNAL.BYPASS },
    reason: CAPABILITY_REASON.RUNTIME_CONSTRAINED,
  },
  {
    name: "uncertain capability",
    override: { certainty: CAPABILITY_SIGNAL.UNKNOWN },
    reason: CAPABILITY_REASON.CAPABILITY_UNCERTAIN,
  },
];

test("the preflight follows the canonical first-match evidence decision order", () => {
  evidenceCases.forEach(({ name, override, reason }) => {
    const decision = resolveCapabilityPreflight({
      ...fullyEligibleSignals,
      ...override,
    });

    assert.equal(decision.result, CAPABILITY_RESULT.EVIDENCE_INDEX, name);
    assert.equal(decision.reason, reason, name);
    assert.equal(Object.isFrozen(decision), true);
  });
});

test("earlier binding bypasses win before later uncertainty", () => {
  assert.deepEqual(
    resolveCapabilityPreflight({
      ...fullyEligibleSignals,
      motion: CAPABILITY_SIGNAL.BYPASS,
      input: CAPABILITY_SIGNAL.UNKNOWN,
      viewport: CAPABILITY_SIGNAL.UNKNOWN,
    }),
    {
      result: CAPABILITY_RESULT.EVIDENCE_INDEX,
      reason: CAPABILITY_REASON.REDUCED_MOTION,
    },
  );
});

test("cinema is eligible only when every required signal positively passes", () => {
  assert.deepEqual(resolveCapabilityPreflight(fullyEligibleSignals), {
    result: CAPABILITY_RESULT.CINEMATIC_DARK_POOL,
    reason: CAPABILITY_REASON.CINEMATIC_ELIGIBLE,
  });

  [
    undefined,
    null,
    {},
    { ...fullyEligibleSignals, explicitEvidenceIntent: "false" },
    { ...fullyEligibleSignals, viewport: "wide" },
    { ...fullyEligibleSignals, certainty: CAPABILITY_SIGNAL.UNKNOWN },
  ].forEach((signals) => {
    assert.deepEqual(resolveCapabilityPreflight(signals), {
      result: CAPABILITY_RESULT.EVIDENCE_INDEX,
      reason: CAPABILITY_REASON.CAPABILITY_UNCERTAIN,
    });
  });
});

test("a thrown signal read fails safely to evidence", () => {
  const throwingSignals = {
    ...fullyEligibleSignals,
    get motion() {
      throw new Error("media query unavailable");
    },
  };

  assert.deepEqual(resolveCapabilityPreflight(throwingSignals), {
    result: CAPABILITY_RESULT.EVIDENCE_INDEX,
    reason: CAPABILITY_REASON.CAPABILITY_UNCERTAIN,
  });
});

test("production reads only approved cheap signals and leaves unresolved checks unknown", () => {
  const desktopWindow = {
    matchMedia(query) {
      return { matches: query === "(pointer: fine)" };
    },
  };
  const signals = readProductionCapabilitySignals(desktopWindow, false);

  assert.deepEqual(signals, {
    explicitEvidenceIntent: false,
    motion: CAPABILITY_SIGNAL.PASS,
    input: CAPABILITY_SIGNAL.PASS,
    viewport: CAPABILITY_SIGNAL.UNKNOWN,
    webgl: CAPABILITY_SIGNAL.UNKNOWN,
    runtime: CAPABILITY_SIGNAL.UNKNOWN,
    certainty: CAPABILITY_SIGNAL.UNKNOWN,
  });
  assert.equal(Object.isFrozen(signals), true);
  assert.deepEqual(resolveCapabilityPreflight(signals), {
    result: CAPABILITY_RESULT.EVIDENCE_INDEX,
    reason: CAPABILITY_REASON.CAPABILITY_UNCERTAIN,
  });
});

test("production reduced-motion and no-fine-pointer signals bind to evidence", () => {
  const reducedMotionWindow = {
    matchMedia(query) {
      return {
        matches:
          query === "(prefers-reduced-motion: reduce)" ||
          query !== "(pointer: fine)",
      };
    },
  };
  const noFinePointerWindow = {
    matchMedia() {
      return { matches: false };
    },
  };

  assert.equal(
    resolveCapabilityPreflight(
      readProductionCapabilitySignals(reducedMotionWindow, false),
    ).reason,
    CAPABILITY_REASON.REDUCED_MOTION,
  );
  assert.equal(
    resolveCapabilityPreflight(
      readProductionCapabilitySignals(noFinePointerWindow, false),
    ).reason,
    CAPABILITY_REASON.TOUCH_OR_NO_FINE_POINTER,
  );
});

test("missing or throwing matchMedia support remains safely uncertain", () => {
  const throwingWindow = {
    matchMedia() {
      throw new Error("blocked");
    },
  };

  [undefined, {}, throwingWindow].forEach((targetWindow) => {
    assert.equal(
      resolveCapabilityPreflight(
        readProductionCapabilitySignals(targetWindow, false),
      ).reason,
      CAPABILITY_REASON.CAPABILITY_UNCERTAIN,
    );
  });
});

test("the preflight module has no UI or cinematic dependency", async () => {
  const source = await readFile(
    new URL("../src/capabilityPreflight.js", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(source, /\b(?:import|export)\s+.+\s+from\s+["']/);
  [
    "react",
    "EvidenceIndex",
    "gsap",
    "@react-three/fiber",
    "three",
    "SignalScene",
    "/assets/",
    "AudioContext",
  ].forEach((prohibited) => assert.equal(source.includes(prohibited), false));
});

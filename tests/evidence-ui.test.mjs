import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { after } from "node:test";

import reactPlugin from "@vitejs/plugin-react";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

import { evidenceIndex } from "../src/data/evidence.js";
import {
  CAPABILITY_REASON,
  CAPABILITY_RESULT,
  CAPABILITY_SIGNAL,
} from "../src/capabilityPreflight.js";
import {
  PORTFOLIO_ROUTES,
  commitDocumentRoute,
  loadPortfolioRoute,
  loadPortfolioRouteWithFallback,
  resolveInitialRoute,
  resolveRouteFromSignals,
} from "../src/route.js";

const vite = await createServer({
  appType: "custom",
  configFile: false,
  plugins: [reactPlugin()],
  server: { middlewareMode: true, hmr: false, ws: false },
});
const { default: EvidenceIndex } = await vite.ssrLoadModule(
  "/src/components/EvidenceIndex.jsx",
);
const renderedIndex = renderToStaticMarkup(
  React.createElement(EvidenceIndex),
);

after(async () => {
  await vite.close();
});

function occurrences(source, pattern) {
  return [...source.matchAll(pattern)].length;
}

const futureEligibleSignals = Object.freeze({
  motion: CAPABILITY_SIGNAL.PASS,
  input: CAPABILITY_SIGNAL.PASS,
  viewport: CAPABILITY_SIGNAL.PASS,
  webgl: CAPABILITY_SIGNAL.PASS,
  runtime: CAPABILITY_SIGNAL.PASS,
  certainty: CAPABILITY_SIGNAL.PASS,
});

function createProductionWindow(hash, options = {}) {
  const { reducedMotion = false, finePointer = true } = options;

  return {
    location: { hash },
    matchMedia(query) {
      return {
        matches:
          query === "(prefers-reduced-motion: reduce)"
            ? reducedMotion
            : finePointer,
      };
    },
  };
}

test("direct intent and production-safe uncertainty resolve before optional loading", async () => {
  assert.equal(
    resolveInitialRoute(createProductionWindow("#evidence")).route,
    PORTFOLIO_ROUTES.EVIDENCE,
  );
  evidenceIndex.routes.sectionHashes.forEach((hash) => {
    assert.equal(
      resolveInitialRoute(createProductionWindow(hash)).route,
      PORTFOLIO_ROUTES.EVIDENCE,
    );
  });
  evidenceIndex.routes.recordHashes.forEach((hash) => {
    assert.equal(
      resolveInitialRoute(createProductionWindow(hash)).route,
      PORTFOLIO_ROUTES.EVIDENCE,
    );
  });

  assert.deepEqual(resolveInitialRoute(createProductionWindow("")), {
    route: PORTFOLIO_ROUTES.EVIDENCE,
    result: CAPABILITY_RESULT.EVIDENCE_INDEX,
    reason: CAPABILITY_REASON.CAPABILITY_UNCERTAIN,
  });
  assert.deepEqual(
    resolveInitialRoute(createProductionWindow("#evidence-unknown")),
    {
      route: PORTFOLIO_ROUTES.EVIDENCE,
      result: CAPABILITY_RESULT.EVIDENCE_INDEX,
      reason: CAPABILITY_REASON.CAPABILITY_UNCERTAIN,
    },
  );
  assert.deepEqual(resolveRouteFromSignals("", futureEligibleSignals), {
    route: PORTFOLIO_ROUTES.CINEMATIC,
    result: CAPABILITY_RESULT.CINEMATIC_DARK_POOL,
    reason: CAPABILITY_REASON.CINEMATIC_ELIGIBLE,
  });

  assert.equal(
    resolveInitialRoute(
      createProductionWindow("", { reducedMotion: true }),
    ).reason,
    CAPABILITY_REASON.REDUCED_MOTION,
  );
  assert.equal(
    resolveInitialRoute(
      createProductionWindow("", { finePointer: false }),
    ).reason,
    CAPABILITY_REASON.TOUCH_OR_NO_FINE_POINTER,
  );

  const calls = [];
  const loaders = {
    [PORTFOLIO_ROUTES.CINEMATIC]: async () => {
      calls.push(PORTFOLIO_ROUTES.CINEMATIC);
      return { default: function CinematicFixture() {} };
    },
  };

  const loaded = await loadPortfolioRoute(
    PORTFOLIO_ROUTES.CINEMATIC,
    loaders,
  );
  assert.equal(typeof loaded.default, "function");
  assert.deepEqual(calls, [PORTFOLIO_ROUTES.CINEMATIC]);
  await assert.rejects(
    loadPortfolioRoute("missing", loaders),
    /No loader is configured/,
  );
});

test("optional-route failure reuses the exact Evidence Index module after cleanup", async () => {
  const EvidenceFixture = function EvidenceFixture() {};
  const evidenceModule = Object.freeze({ default: EvidenceFixture });
  const importError = new Error("cinematic import rejected");
  const cleanupCalls = [];
  const loadedRoute = await loadPortfolioRouteWithFallback(
    PORTFOLIO_ROUTES.CINEMATIC,
    {
      [PORTFOLIO_ROUTES.CINEMATIC]: async () => {
        throw importError;
      },
    },
    evidenceModule,
    async (error) => cleanupCalls.push(error),
  );

  assert.equal(loadedRoute.route, PORTFOLIO_ROUTES.EVIDENCE);
  assert.equal(loadedRoute.module, evidenceModule);
  assert.equal(loadedRoute.module.default, EvidenceFixture);
  assert.equal(loadedRoute.usedFallback, true);
  assert.equal(loadedRoute.error, importError);
  assert.deepEqual(cleanupCalls, [importError]);
  assert.equal(Object.isFrozen(loadedRoute), true);

  const directRoute = await loadPortfolioRouteWithFallback(
    PORTFOLIO_ROUTES.EVIDENCE,
    {},
    evidenceModule,
  );
  assert.equal(directRoute.module, evidenceModule);
  assert.equal(directRoute.usedFallback, false);
});

test("cleanup failure cannot block the exact Evidence Index fallback", async () => {
  const evidenceModule = Object.freeze({
    default: function EvidenceFixture() {},
  });
  const loadedRoute = await loadPortfolioRouteWithFallback(
    PORTFOLIO_ROUTES.CINEMATIC,
    {},
    evidenceModule,
    async () => {
      throw new Error("cleanup failed");
    },
  );

  assert.equal(loadedRoute.route, PORTFOLIO_ROUTES.EVIDENCE);
  assert.equal(loadedRoute.module, evidenceModule);
  assert.equal(loadedRoute.usedFallback, true);
});

test("document route commitment is explicit and idempotent", () => {
  const targetDocument = {
    documentElement: { dataset: {} },
    title: "Nguyen Trung Kien — The Unseen Layer",
  };

  assert.equal(
    commitDocumentRoute(PORTFOLIO_ROUTES.EVIDENCE, targetDocument),
    true,
  );
  assert.equal(
    targetDocument.documentElement.dataset.portfolioRoute,
    PORTFOLIO_ROUTES.EVIDENCE,
  );
  assert.equal(targetDocument.title, "Evidence Index — Nguyen Trung Kien");
  assert.equal(
    commitDocumentRoute(PORTFOLIO_ROUTES.EVIDENCE, targetDocument),
    false,
  );
  assert.equal(
    commitDocumentRoute(PORTFOLIO_ROUTES.CINEMATIC, targetDocument),
    true,
  );
  assert.equal(
    targetDocument.title,
    "Lotus Experience — Nguyen Trung Kien",
  );
});

test("the rendered index has one semantic heading tree and a working first skip link", () => {
  assert.equal(occurrences(renderedIndex, /<h1(?:\s|>)/g), 1);
  assert.equal(occurrences(renderedIndex, /<article(?:\s|>)/g), 4);
  assert.equal(occurrences(renderedIndex, /<canvas(?:\s|>)/g), 0);
  assert.equal(occurrences(renderedIndex, /<audio(?:\s|>)/g), 0);
  assert.equal(occurrences(renderedIndex, /<img(?:\s|>)/g), 0);

  const headingLevels = [
    ...renderedIndex.matchAll(/<h([1-6])(?:\s|>)/g),
  ].map((match) => Number(match[1]));
  assert.equal(headingLevels[0], 1);
  headingLevels.slice(1).forEach((level, index) => {
    assert.ok(
      level <= headingLevels[index] + 1,
      `heading level jumped from h${headingLevels[index]} to h${level}`,
    );
  });

  const firstAnchor = renderedIndex.indexOf("<a ");
  const skipLink = renderedIndex.indexOf(
    '<a class="evidence-skip-link" href="#evidence-ledger">',
  );
  assert.equal(firstAnchor, skipLink);
  assert.match(
    renderedIndex,
    /<section id="evidence-ledger"[^>]*tabindex="-1"/,
  );
  assert.match(renderedIndex, /id="idx-orientation-identity-heading" tabindex="-1"/);
});

test("the development header links to the Dark Pool test preview", () => {
  assert.match(
    renderedIndex,
    /<nav aria-label="Portfolio"><a href="\/\?preview=dark-pool">Dark pool<\/a><a href="#evidence" aria-current="page">Evidence<\/a>/,
  );
});

test("the rendered ledger contains the exact records, capabilities, and claim lineage", () => {
  evidenceIndex.records.forEach((record) => {
    assert.equal(
      occurrences(renderedIndex, new RegExp(`id="${record.anchor}"`, "g")),
      1,
    );
    assert.match(renderedIndex, new RegExp(`href="#${record.anchor}"`));

    record.claims.forEach((claim) => {
      assert.equal(
        occurrences(renderedIndex, new RegExp(`>${claim.id}<`, "g")),
        1,
      );
      assert.match(renderedIndex, new RegExp(claim.verification));
      claim.proofLinks.forEach((link) => {
        assert.ok(renderedIndex.includes(`href="${link.href}"`));
      });
    });
  });

  evidenceIndex.capabilities.forEach((capability) => {
    const record = evidenceIndex.records.find(
      (candidate) => candidate.id === capability.recordIds[0],
    );
    assert.ok(renderedIndex.includes(capability.label));
    assert.ok(renderedIndex.includes(`href="#${record.anchor}"`));
  });

  [
    "Problem",
    "Contribution",
    "Approach",
    "Maturity",
    "Verification",
    "Proof",
    "Source and version",
    "Limitation",
    "Record provenance",
    "Record limitations",
  ].forEach((label) => assert.ok(renderedIndex.includes(label)));

  assert.doesNotMatch(
    renderedIndex,
    /Face Attendance|Intent Recognition|Legal Dataset|Speech Emotion|Vietnamese NER/,
  );
  assert.doesNotMatch(renderedIndex, /<details(?:\s|>)/);
});

test("external links disclose new-tab behavior and blocked destinations are not anchors", () => {
  const expectedExternalLinks =
    evidenceIndex.records.reduce(
      (total, record) =>
        total +
        1 +
        record.claims.reduce(
          (claimTotal, claim) => claimTotal + claim.proofLinks.length,
          0,
        ),
      0,
    ) +
    evidenceIndex.professionalLinks.filter(
      (link) => link.available && link.type === "external",
    ).length;

  assert.equal(
    occurrences(renderedIndex, /target="_blank"/g),
    expectedExternalLinks,
  );
  assert.equal(
    occurrences(renderedIndex, /rel="noopener noreferrer"/g),
    expectedExternalLinks,
  );
  assert.equal(
    occurrences(renderedIndex, /opens in a new tab/g),
    expectedExternalLinks,
  );

  const unavailableDestinations = [
    ...renderedIndex.matchAll(
      /<li class="professional-destination is-unavailable">([\s\S]*?)<\/li>/g,
    ),
  ].map((match) => match[1]);
  assert.equal(unavailableDestinations.length, 2);
  assert.ok(unavailableDestinations.some((item) => item.includes("LinkedIn")));
  assert.ok(unavailableDestinations.some((item) => item.includes("CV")));
  unavailableDestinations.forEach((item) => assert.doesNotMatch(item, /<a /));
});

test("the evidence boot graph excludes cinematic modules and local scene assets", async () => {
  const [
    mainSource,
    routeSource,
    preflightSource,
    indexSource,
    indexStyles,
    appSource,
    htmlSource,
  ] =
    await Promise.all([
      readFile(new URL("../src/main.jsx", import.meta.url), "utf8"),
      readFile(new URL("../src/route.js", import.meta.url), "utf8"),
      readFile(
        new URL("../src/capabilityPreflight.js", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL("../src/components/EvidenceIndex.jsx", import.meta.url),
        "utf8",
      ),
      readFile(new URL("../src/evidence-index.css", import.meta.url), "utf8"),
      readFile(new URL("../src/App.jsx", import.meta.url), "utf8"),
      readFile(new URL("../index.html", import.meta.url), "utf8"),
    ]);

  const evidenceBootSource =
    `${mainSource}\n${routeSource}\n${preflightSource}\n${indexSource}`;
  [
    'from "gsap"',
    'from "@gsap/react"',
    'from "@react-three/fiber"',
    'from "three"',
    "SignalScene",
    "/assets/",
    "AudioContext",
  ].forEach((prohibited) => {
    assert.equal(
      routeSource.includes(prohibited) || indexSource.includes(prohibited),
      false,
      `${prohibited} must not enter the evidence route graph`,
    );
  });

  assert.doesNotMatch(mainSource, /^import\s+App\s+from/m);
  assert.doesNotMatch(mainSource, /^import\s+["']\.\/styles\.css["']/m);
  assert.match(
    mainSource,
    /import EvidenceIndex from "\.\/components\/EvidenceIndex\.jsx";/,
  );
  assert.doesNotMatch(mainSource, /import\("\.\/App\.jsx"\)/);
  assert.doesNotMatch(mainSource, /RouteLoadFailure|Portfolio route unavailable/);
  assert.doesNotMatch(mainSource, /console\.(?:error|warn)/);
  assert.match(
    mainSource,
    /Object\.freeze\(\{ default: EvidenceIndex \}\)/,
  );
  assert.match(appSource, /import "\.\/styles\.css";/);

  const decisionCall = mainSource.indexOf("resolveInitialRoute(window)");
  const commitCall = mainSource.indexOf(
    "commitDocumentRoute(initialDecision.route, document);",
  );
  const loadCall = mainSource.indexOf(
    "await loadPortfolioRouteWithFallback(",
  );
  assert.ok(decisionCall >= 0 && commitCall > decisionCall);
  assert.ok(commitCall >= 0 && loadCall > commitCall);
  assert.equal(
    occurrences(mainSource, /ReactDOM\.createRoot\(/g),
    1,
  );

  assert.doesNotMatch(indexStyles, /url\(/);
  assert.match(indexStyles, /@media \(min-width: 48rem\)/);
  assert.match(indexStyles, /@media \(min-width: 64rem\)/);
  assert.match(indexStyles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(htmlSource, /<a class="skip-link"/);
  assert.ok(evidenceBootSource.includes("PORTFOLIO_ROUTES.EVIDENCE"));
  assert.ok(evidenceBootSource.includes("resolveCapabilityPreflight"));
});

import { evidenceIndex } from "./data/evidence.js";
import { isEvidenceIntentHash } from "./data/evidenceSchema.js";
import {
  CAPABILITY_RESULT,
  readProductionCapabilitySignals,
  resolveCapabilityPreflight,
} from "./capabilityPreflight.js";

export const PORTFOLIO_ROUTES = Object.freeze({
  EVIDENCE: "evidence",
  CINEMATIC: "cinematic",
});

function createRouteDecision(preflightDecision) {
  return Object.freeze({
    route:
      preflightDecision.result === CAPABILITY_RESULT.CINEMATIC_DARK_POOL
        ? PORTFOLIO_ROUTES.CINEMATIC
        : PORTFOLIO_ROUTES.EVIDENCE,
    result: preflightDecision.result,
    reason: preflightDecision.reason,
  });
}

export function resolveRouteFromSignals(hash, signals) {
  const explicitEvidenceIntent = isEvidenceIntentHash(hash, evidenceIndex);

  if (explicitEvidenceIntent) {
    return createRouteDecision(
      resolveCapabilityPreflight({ explicitEvidenceIntent: true }),
    );
  }

  try {
    return createRouteDecision(
      resolveCapabilityPreflight({
        explicitEvidenceIntent: false,
        motion: signals?.motion,
        input: signals?.input,
        viewport: signals?.viewport,
        webgl: signals?.webgl,
        runtime: signals?.runtime,
        certainty: signals?.certainty,
      }),
    );
  } catch {
    return createRouteDecision(resolveCapabilityPreflight(undefined));
  }
}

export function resolveInitialRoute(targetWindow) {
  const hash = targetWindow?.location?.hash ?? "";
  const explicitEvidenceIntent = isEvidenceIntentHash(hash, evidenceIndex);
  const signals = readProductionCapabilitySignals(
    targetWindow,
    explicitEvidenceIntent,
  );

  return resolveRouteFromSignals(hash, signals);
}

export function commitDocumentRoute(route, targetDocument) {
  const routeOwner = targetDocument.documentElement;

  if (routeOwner.dataset.portfolioRoute === route) {
    return false;
  }

  routeOwner.dataset.portfolioRoute = route;

  if (route === PORTFOLIO_ROUTES.EVIDENCE) {
    targetDocument.title = "Evidence Index — Nguyen Trung Kien";
  } else if (route === PORTFOLIO_ROUTES.CINEMATIC) {
    targetDocument.title = "Lotus Experience — Nguyen Trung Kien";
  }

  return true;
}

export function loadPortfolioRoute(route, loaders) {
  const loadRoute = loaders[route];

  if (typeof loadRoute !== "function") {
    return Promise.reject(new Error(`No loader is configured for route "${route}".`));
  }

  return loadRoute();
}

export async function loadPortfolioRouteWithFallback(
  route,
  loaders,
  evidenceModule,
  cleanup = () => {},
) {
  if (route === PORTFOLIO_ROUTES.EVIDENCE) {
    return Object.freeze({
      route,
      module: evidenceModule,
      usedFallback: false,
    });
  }

  try {
    const routeModule = await loadPortfolioRoute(route, loaders);

    if (typeof routeModule?.default !== "function") {
      throw new Error(`The "${route}" route has no component export.`);
    }

    return Object.freeze({
      route,
      module: routeModule,
      usedFallback: false,
    });
  } catch (error) {
    try {
      await cleanup(error);
    } catch {
      // Cleanup failure cannot block the complete Evidence Index.
    }

    return Object.freeze({
      route: PORTFOLIO_ROUTES.EVIDENCE,
      module: evidenceModule,
      usedFallback: true,
      error,
    });
  }
}

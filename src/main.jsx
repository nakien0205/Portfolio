import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/manrope/400.css";
import "@fontsource/manrope/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import EvidenceIndex from "./components/EvidenceIndex.jsx";
import {
  PORTFOLIO_ROUTES,
  commitDocumentRoute,
  loadPortfolioRouteWithFallback,
  resolveInitialRoute,
} from "./route.js";

const evidenceModule = Object.freeze({ default: EvidenceIndex });

const routeLoaders = Object.freeze({
  [PORTFOLIO_ROUTES.CINEMATIC]: () =>
    import("./components/CinematicRoute.jsx"),
});

let initialDecision = resolveInitialRoute(window);
let initialHubPreview = null;

if (import.meta.env.DEV) {
  const {
    resolveDevelopmentCinematicPreview,
    resolveLotusHubPreview,
  } = await import(
    "./cinematicPreview.js"
  );
  initialDecision =
    resolveDevelopmentCinematicPreview(window) ?? initialDecision;
  if (initialDecision.route === PORTFOLIO_ROUTES.CINEMATIC) {
    initialHubPreview = resolveLotusHubPreview(window);
  }
}

commitDocumentRoute(initialDecision.route, document);

const loadedRoute = await loadPortfolioRouteWithFallback(
  initialDecision.route,
  routeLoaders,
  evidenceModule,
);
commitDocumentRoute(loadedRoute.route, document);

function evidenceLocation(targetHash) {
  const nextLocation = new URL(window.location.href);
  nextLocation.search = "";
  nextLocation.hash = targetHash;
  return `${nextLocation.pathname}${nextLocation.search}${nextLocation.hash}`;
}

class PortfolioRouteBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    this.props.onRouteFailure(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function PortfolioRuntime({ initialLoadedRoute, hubPreview = null }) {
  const [activeRoute, setActiveRoute] = React.useState(initialLoadedRoute);

  const exitToEvidence = React.useCallback((targetHash = "#evidence") => {
    window.history.pushState(null, "", evidenceLocation(targetHash));
    commitDocumentRoute(PORTFOLIO_ROUTES.EVIDENCE, document);
    setActiveRoute(
      Object.freeze({
        route: PORTFOLIO_ROUTES.EVIDENCE,
        module: evidenceModule,
        usedFallback: false,
      }),
    );
  }, []);

  const failToEvidence = React.useCallback(() => {
    exitToEvidence("#evidence");
  }, [exitToEvidence]);

  const RouteComponent = activeRoute.module.default;

  return (
    <PortfolioRouteBoundary
      key={activeRoute.route}
      onRouteFailure={failToEvidence}
    >
      <RouteComponent
        hubPreview={hubPreview}
        onExitToEvidence={exitToEvidence}
        onRouteFailure={failToEvidence}
      />
    </PortfolioRouteBoundary>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <PortfolioRuntime
      initialLoadedRoute={loadedRoute}
      hubPreview={initialHubPreview}
    />
  </React.StrictMode>,
);

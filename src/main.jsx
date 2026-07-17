import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/manrope/400.css";
import "@fontsource/manrope/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import EvidenceIndex from "./components/EvidenceIndex.jsx";
import {
  commitDocumentRoute,
  loadPortfolioRouteWithFallback,
  resolveInitialRoute,
} from "./route.js";

const routeLoaders = Object.freeze({});
const evidenceModule = Object.freeze({ default: EvidenceIndex });

const initialDecision = resolveInitialRoute(window);
commitDocumentRoute(initialDecision.route, document);

const loadedRoute = await loadPortfolioRouteWithFallback(
  initialDecision.route,
  routeLoaders,
  evidenceModule,
);
commitDocumentRoute(loadedRoute.route, document);

const RouteComponent = loadedRoute.module.default;

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <RouteComponent />
  </React.StrictMode>,
);

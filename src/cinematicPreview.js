import { CAPABILITY_SIGNAL } from "./capabilityPreflight.js";
export { resolveLotusHubPreview } from "./lotusHubPreview.js";
import { resolveRouteFromSignals } from "./route.js";

export const CINEMATIC_PREVIEW_PARAMETER = "preview";
export const CINEMATIC_PREVIEW_VALUE = "dark-pool";

const DEVELOPMENT_PREVIEW_SIGNALS = Object.freeze({
  motion: CAPABILITY_SIGNAL.PASS,
  input: CAPABILITY_SIGNAL.PASS,
  viewport: CAPABILITY_SIGNAL.PASS,
  webgl: CAPABILITY_SIGNAL.PASS,
  runtime: CAPABILITY_SIGNAL.PASS,
  certainty: CAPABILITY_SIGNAL.PASS,
});

export function resolveDevelopmentCinematicPreview(targetWindow) {
  try {
    const location = targetWindow?.location;
    const parameters = new URLSearchParams(location?.search ?? "");

    if (
      parameters.get(CINEMATIC_PREVIEW_PARAMETER) !==
      CINEMATIC_PREVIEW_VALUE
    ) {
      return null;
    }

    return resolveRouteFromSignals(
      location?.hash ?? "",
      DEVELOPMENT_PREVIEW_SIGNALS,
    );
  } catch {
    return null;
  }
}

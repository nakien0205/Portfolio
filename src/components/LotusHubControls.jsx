import { useEffect, useRef } from "react";
import { DARK_POOL_PHASE } from "../darkPoolRuntime.js";
import {
  LOTUS_HUB_ARROW_KEYS,
  getLotusHubPetalLabel,
  getLotusHubSpatialNeighbor,
} from "../lotusHubRuntime.js";

export default function LotusHubControls({
  destinations,
  focusRestoreSequence,
  neighbors,
  onActivate,
  onFocusChange,
  onPressChange,
  onRovingFocusChange,
  phase,
  rememberedFocusId,
  retrievedIds,
  selectedId,
}) {
  const buttonRefs = useRef(new Map());
  const busy = phase === DARK_POOL_PHASE.HUB_TRANSITION_BUSY;
  const rememberedDestination = destinations.find(
    (destination) => destination.id === rememberedFocusId,
  );
  const rovingId =
    rememberedDestination?.id ?? destinations[0]?.id ?? null;

  useEffect(() => {
    if (
      focusRestoreSequence <= 0 ||
      phase !== DARK_POOL_PHASE.HUB_READY ||
      rovingId === null
    ) {
      return;
    }

    buttonRefs.current.get(rovingId)?.focus({ preventScroll: true });
  }, [focusRestoreSequence, phase, rovingId]);

  const handleKeyDown = (event, destinationId) => {
    if (
      !busy &&
      (event.key === "Enter" || event.key === " ")
    ) {
      onPressChange(destinationId);
      return;
    }

    if (!LOTUS_HUB_ARROW_KEYS.includes(event.key)) {
      return;
    }

    event.preventDefault();
    if (busy) {
      return;
    }

    const neighborId = getLotusHubSpatialNeighbor(
      neighbors,
      destinationId,
      event.key,
    );
    if (!neighborId) {
      return;
    }

    onRovingFocusChange(neighborId);
    buttonRefs.current.get(neighborId)?.focus({ preventScroll: true });
  };

  return (
    <ul
      className="lotus-hub-destination-list visually-hidden"
      aria-label="Lotus destinations"
      aria-busy={busy ? "true" : undefined}
    >
      {destinations.map((destination) => {
        const destinationId = destination.id;

        return (
          <li key={destinationId}>
            <button
              ref={(node) => {
                if (node) {
                  buttonRefs.current.set(destinationId, node);
                } else {
                  buttonRefs.current.delete(destinationId);
                }
              }}
              className="lotus-hub-petal-control"
              type="button"
              aria-disabled={busy ? "true" : undefined}
              aria-label={getLotusHubPetalLabel(
                destinationId,
                retrievedIds,
                selectedId,
              )}
              data-lotus-petal-id={destinationId}
              tabIndex={!busy && destinationId === rovingId ? 0 : -1}
              onBlur={() => {
                onFocusChange(null);
                onPressChange(null);
              }}
              onClick={() => {
                if (!busy) {
                  onActivate(destinationId);
                }
              }}
              onFocus={() => {
                if (!busy) {
                  onRovingFocusChange(destinationId);
                  onFocusChange(destinationId);
                }
              }}
              onKeyDown={(event) =>
                handleKeyDown(event, destinationId)
              }
              onKeyUp={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  onPressChange(null);
                }
              }}
              onPointerDown={(event) => {
                if (!busy && event.button === 0) {
                  onPressChange(destinationId);
                }
              }}
              onPointerUp={() => onPressChange(null)}
            >
              {getLotusHubPetalLabel(
                destinationId,
                retrievedIds,
                selectedId,
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

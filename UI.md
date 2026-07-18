# Dark Pool UI Review

Date: 2026-07-17

This file records the user's review of the Dark Pool preview and the decisions that should guide future work.

## Review

1. The Dark Pool does not yet behave like a pool of water. It currently looks like a dark surface with a cursor-driven wave effect. The desired result is a water surface with waves that propagate and react to the cursor using believable water physics.
2. The camera view is wrong. Before the Lotus is activated, the camera should view the water from a 30-degree elevation. After the Lotus is activated, the camera should move to a 90-degree top-down view.
3. The reflected light is wrong. The cursor should act as the light source. The water should respond to that moving light with reflection that feels similar to ray-traced light.

## Resolution update — 2026-07-18

The numbered review above is preserved as the original problem record. Problem 1 is now resolved and accepted after browser tuning.

The accepted water response is a compact directional finger wake, not a cursor-sized droplet source. It accounts for cursor movement direction, speed, and distance; uses smooth sampling to hide the simulation grid; damps and clears within about 0.9 seconds; does not accumulate into unstable resonance during repeated circular movement; and cannot be triggered by the Lotus, pointer entry, or focus restoration.

Problem 3 remains open and is not part of this resolution.

## Current pass: camera correction

The camera angle and the lens angle are different controls:

- Camera elevation describes where the camera is placed above the water.
- Field of view describes the camera lens.

The old camera used a 42-degree field of view, but its position produced a camera elevation of only about 12 degrees. The corrected contract is:

- Dormant scene: 30-degree camera elevation.
- Lotus activation: the camera begins a rehearsed move toward the overhead view.
- Open Lotus: 90-degree camera elevation, directly above the water.
- Lens: keep the existing 42-degree field of view so this change tests the requested viewing angle without also changing the lens.
- Portrait framing: increase camera distance during the top-down move when needed so the open Lotus is not clipped; this does not change the 90-degree elevation.

### Motion specification

- Purpose: make the surface read as a pool before activation, then reveal the Lotus clearly from above.
- Trigger: activation of the Lotus by pointer, keyboard, or the semantic control.
- Sequence: hold at 30 degrees while dormant; begin the move immediately on activation; settle at 90 degrees during the opening sequence.
- Affected element: the existing React Three Fiber camera only.
- Pointer response: the small dormant camera drift fades out during the move so the final view is exactly top-down.
- Static end state: the camera remains at 90 degrees after the Lotus opens.
- Touch behavior: the same camera sequence follows activation, with a portrait pullback that keeps the Lotus in frame; essential information does not depend on hover.
- Reduced motion: the existing evidence route remains the composed non-cinematic path.
- Performance budget: no new canvas, render pass, dependency, or React frame-by-frame state.
- Removal plan: this replaces the old raw camera position values and the old opening drift.

## Deferred work

Problems 1 and 3 were not part of the camera correction. Problem 1 has since been resolved. Problem 3 remains deferred; its recommended implementation, estimates, risks, and acceptance checks are recorded in `DARK_POOL_PROPOSAL.md`.

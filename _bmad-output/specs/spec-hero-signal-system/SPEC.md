---
id: SPEC-hero-signal-system
companions:
  - experience-rules.md
sources:
  - ../../brainstorming/brainstorm-hero-signal-system-2026-07-16/brainstorm-intent.md
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate. Source documents listed in frontmatter are for traceability only.

# Lotus Evidence Experience

## Why

This vision replaces linear portfolio navigation with a calm, self-directed ritual that represents a multi-perspective thinker exploring competing paths and converging on evidence-backed conclusions. Professional visitors must still be able to bypass the experience and reach complete, credible evidence quickly.

## Capabilities

- **CAP-1**
  - **intent:** The system can admit only suitable desktop contexts to the cinematic experience and route every other context directly to the evidence index.
  - **success:** Wide-screen fine-pointer contexts without reduced-motion preference and with sufficient runtime capability can enter the dark pool; touch-first, narrow, constrained, reduced-motion, or WebGL-failed contexts receive the evidence index before cinematic assets, audio, or the 3D scene initialize.

- **CAP-2**
  - **intent:** A desktop visitor can discover the closed lotus through unguided, pointer-responsive play in the dark pool.
  - **success:** Pointer movement produces slow water response and dim local light, a faint autonomous lotus cue keeps discovery possible, and no instruction, puzzle framing, destination hint, or progress pressure is shown.

- **CAP-3**
  - **intent:** A visitor can open a lotus and choose any destination from a structurally variable set of unlabeled petals.
  - **success:** Supplying any supported destination count produces the same count of usable petals; default, pointer, keyboard-focus, active, and retrieved states are legible without previewing, ranking, recommending, or naming destinations.

- **CAP-4**
  - **intent:** A visitor can enter a short evidence chapter that presents one focused argument and return to the hub.
  - **success:** The chapter contains a problem, a visual decision moment, one credible artifact or metric, one honest limitation, and a return; it becomes readable when assembly completes and remains usable without audio.

- **CAP-5**
  - **intent:** The experience can carry entry, return, and revisit through one reusable authored transition language.
  - **success:** Every journey preserves capture, pull, transit, and ordered reconstruction in sequence; holding the primary pointer runs the complete sequence at roughly twice its normal rate without skipping a phase.

- **CAP-6**
  - **intent:** A visitor can return to the lotus with visible, session-only retrieval progress and revisit any petal.
  - **success:** Returning restores hub orientation, retrieved petals are pale and illuminated, arbitrary order and revisits remain available, and reload or a new visit clears retrieval state.

- **CAP-7**
  - **intent:** A visitor can deliberately exit the cinematic shell for the evidence index at any time.
  - **success:** Holding Escape shows circular progress and opens the index after about one second; releasing early cancels the exit without changing route or progress.

- **CAP-8**
  - **intent:** A visitor can use a complete, restrained evidence index as the stable professional portfolio route.
  - **success:** The index covers the agreed portfolio inventory with compact navigation, claims beside proof, normal project anchors, and direct repository links, and remains usable without motion, WebGL, or audio.

- **CAP-9**
  - **intent:** Completing the final destination set can turn the flower center into the natural convergence route to the evidence index.
  - **success:** After every mapped petal is retrieved, accumulated petal and center illumination makes the center operable and opening it reaches the evidence index; incomplete states do not imply a recommended next petal.

- **CAP-10**
  - **intent:** A desktop visitor can opt into one coherent sound language and mute it without losing experience coherence.
  - **success:** No sound begins before deliberate interaction, a visible mute control remains available throughout the cinematic route, chapters share one restrained palette, retrieval can add harmonic warmth, and every journey remains understandable when silent.

## Constraints

- Build in the active Vite, React, GSAP, and React Three Fiber application under `src/`; do not revive the retired Framer experiment.
- This is a full information-architecture and navigation redesign, but the evidence index is always the stable fast-access route.
- Every page visit starts at the dark pool and retrieval progress exists only for that visit.
- Petal count is data-variable; destinations stay hidden, unranked, freely ordered, active after retrieval, and revisitable.
- Chapters are short, have no shareable chapter URLs, and stop atmospheric spectacle when evidence becomes readable.
- Entry, return, and revisit always play the complete transition; acceleration changes rate only.
- The capability gate runs before heavy cinematic assets initialize.
- Reduced-motion, touch-first, narrow, constrained, and WebGL-failed contexts bypass the cinematic route.
- The complete interaction, transition, sound, fallback, staging, and risk rules in `experience-rules.md` are binding.

## Non-goals

- A mobile or touch-first version of the cinematic lotus experience.
- Destination mapping or five-element petal identities before the portfolio content structure is decided.
- Petal labels, previews, rankings, recommendations, or prescribed chapter order.
- Shareable chapter URLs, cross-visit personalization, or shortened return and revisit transitions.
- Separate decorative hero effects, spectacle-first cosmology or intelligence-awakening framing, game-trailer treatment, prolonged shake or blur, unsupported imagery, or copied portal choreography.

## Success signal

A capable desktop visitor can discover and open the lotus without guidance, choose any unlabeled petal, complete one readable evidence chapter, return with visible retrieval state, revisit it, accelerate but not skip the authored transition, and hold Escape to reach the evidence index. Every bypass context receives the complete index without loading the cinematic system.

## Open Questions

- What final destination count and mapping should replace prototype data after the vertical slice is validated?
- What exact problem, decision moment, artifact or metric, limitation, and evidence links belong in the prototype chapter and later chapters?
- What portfolio content structure and complete claim-to-proof inventory define the evidence index?
- Which measurable device and runtime thresholds define a capable versus constrained desktop?
- What accessible petal names communicate focus and retrieved state without disclosing destination identity?
- Should the mute choice persist only during the page visit or across reloads and later visits?
- Whether and how five-element identities apply remains deferred until destinations exist.
- Which final timing, fragment, imagery, typography, and audio parameters should be accepted after browser validation?

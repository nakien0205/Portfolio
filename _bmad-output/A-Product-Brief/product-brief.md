# Project Brief: Portfolio

> Simplified Brief — essential context for design work

**Created:** 2026-07-16  
**Author:** Jack  
**Brief Type:** Simplified  
**Project Type:** Brownfield implementation with a Kaikaku-scale transformation

---

## Project Scope

Transform the existing Vite, React, GSAP, and React Three Fiber portfolio into a two-route web experience.

Suitable desktop visitors can enter the **Lotus Evidence Experience**: a calm, nonlinear journey where they discover an unlabeled lotus, freely choose a petal, view a short evidence-backed chapter, and return with visible progress for the current page visit.

Every bypass or failure context receives a complete professional **evidence index** directly. This includes touch-first, narrow-screen, reduced-motion, constrained-runtime, and WebGL-failed contexts.

The first delivery proves the architecture with:

- the complete evidence index;
- the pre-load capability gate;
- the dark-pool opening;
- a data-variable lotus hub;
- one petal and one complete evidence chapter;
- the reusable full transition and return;
- session-only retrieval state;
- hold-to-accelerate behavior;
- the cancellable hold-Escape exit.

The final destination set is not part of the first delivery.

---

## Challenge / Opportunity

The current portfolio demonstrates strong cinematic craft and useful evidence-first content, but it is built around one long linear scroll sequence. Page content, media queries, pointer handling, GSAP choreography, and the 3D bridge are concentrated in one component without an explicit route or experience state machine.

Direct browser inspection confirmed three failures against the new contract:

- touch and narrow contexts still load the WebGL canvas and cinematic hero;
- reduced motion avoids WebGL but still presents the old hero instead of the evidence index;
- WebGL failure creates a blank scene and renderer errors rather than failing safely.

The opportunity is to express a calm, multi-perspective thinker who explores competing paths and converges on evidence-backed conclusions, while giving professional visitors a faster and more reliable way to assess the work.

The central design tension is intentional mystery and self-directed exploration versus the need for quick, complete, credible professional evidence.

---

## Audiences and Professional Outcome

### Primary audience

Technical hiring managers assessing the owner's suitability for Machine Learning or AI Engineer roles.

### Secondary audience

Recruiters and other professional visitors who need a clear, fast overview before deeper technical assessment.

### Desired outcome

Earn interviews by making the owner's technical judgment, implementation ability, and evidence quality credible and easy to assess.

The cinematic route may deepen interest, but it is not the fastest evaluation route. The evidence index owns efficient professional assessment.

---

## Design Goals

### Functional

- Decide the route before cinematic code, 3D assets, or audio initialize.
- Let admitted desktop visitors discover and open the lotus without instructions or puzzle framing.
- Support a variable number of usable, unlabeled, unranked, freely ordered petals.
- Make pointer, keyboard-focus, active, and retrieved states legible without revealing destination identity.
- Present one short chapter containing a problem, a visual decision moment, one credible artifact or metric, one honest limitation, and a clear return.
- Use the same transition grammar for entry, return, and revisit: capture, pull, transit, reconstruction, and settle.
- Let pointer hold run the complete transition at roughly twice its normal rate without skipping phases.
- Restore hub orientation and session-only retrieval state after return.
- Keep retrieved petals revisitable.
- Provide a cancellable hold-Escape route to the evidence index.
- Keep the complete evidence index usable without motion, WebGL, or audio.

### Experience

- Feel calm, deliberate, mysterious, self-directed, and carefully rehearsed.
- Represent exploration followed by evidence-backed convergence.
- Stop atmospheric spectacle when chapter evidence becomes readable.
- Preserve comfort and orientation through restrained peripheral force, blur, distortion, and camera impact.
- Avoid game-trailer, cosmology, intelligence-awakening, decorative technical-demo, or copied-portal treatment.

### Professional

- Put claims beside proof and honest limitations.
- Preserve ordinary project anchors and direct repository, CV, email, and LinkedIn access.
- Make the evidence index the complete professional portfolio, not a reduced fallback notice.
- Ensure the cinematic shell never blocks the fastest path to credible evidence.

---

## Success Criteria

For the first slice, success is defined by the behavioral acceptance tests in the canonical SPEC and `experience-rules.md`.

The slice must demonstrate that:

- admitted desktop visitors can discover the lotus without guidance;
- a variable lotus renders usable unlabeled petals;
- one petal enters one complete readable chapter and returns without losing orientation;
- entry, return, and revisit preserve every transition phase;
- pointer hold accelerates without skipping or jumping;
- Escape hold completes after about one second and early release cancels safely;
- retrieved state is visible, revisitable, freely ordered, and reset by reload;
- audio remains silent until deliberate interaction and the experience remains coherent without it;
- every bypass context receives the evidence index without cinematic initialization;
- the index contains the approved claim-to-proof inventory and direct evidence links;
- desktop and bypass/mobile behavior pass real-browser inspection without unsafe failure, duplicate canvases or listeners, stale triggers, or blocking console errors.

Numeric engagement, loading, frame-time, comprehension, and conversion targets are deferred until the first browser-tested slice establishes a measurable baseline.

---

## Constraints

### Technical

- Build only in the active Vite, React, GSAP, and React Three Fiber application under `src/`.
- Do not revive or blend in the retired Framer experiment.
- Keep at most one primary real-time canvas.
- Run the capability gate before importing or initializing cinematic code, scene assets, or audio.
- Keep retrieval state in memory for the current page visit; reload or a new visit clears it.
- Do not create public or shareable routes for individual chapters.
- Keep the petal count data-variable.
- Preserve demand-driven rendering and mutable animation refs where appropriate.
- Introduce bounded feature modules instead of extending the existing monolithic `App.jsx`.

### Interaction and accessibility

- Do not label, preview, rank, recommend, or prescribe the order of hidden destinations.
- Do not make hover the only carrier of essential information.
- Route reduced-motion users to the evidence index rather than shortening the cinematic experience.
- Route touch-first and narrow-screen visitors to the evidence index rather than a degraded Lotus route.
- Start audio only after deliberate interaction; audio cannot carry essential meaning.
- Entry, return, and revisit always play the complete transition; acceleration changes rate only.

### Delivery

- Limit the first implementation to the Must vertical slice.
- Establish the evidence inventory and index before final petal mapping.
- Validate the slice in real browsers before expanding it.
- There is no fixed deadline or budget for the current slice.
- Retain the current static Vite deployment approach unless implementation evidence shows it is insufficient.
- Analytics are deferred for the first slice.
- Codex must not create commits; the user owns all commits.

---

## Preservation Boundaries

### Preserve

- Evidence-first project writing, proof notes, and honest qualifications.
- Direct repository, CV, email, and LinkedIn links.
- Credible local evidence assets.
- One lazy-loaded R3F canvas.
- Mutable frame-level refs and `frameloop="demand"` where useful.
- The keyboard skip-link principle, adapted to direct evidence-index access.

### Replace

- The monolithic page and motion ownership.
- The current media-query-only fallback logic.
- The mobile and reduced-motion versions of the old cinematic hero.
- Embedded project arrays with an approved evidence data model.
- The old hero timeline with the reusable Lotus transition controller.
- Unhandled WebGL initialization with a safe pre-load gate.

### Retire

- The screen reticle and probe UI.
- The signal-particle field as the hero.
- The feature stack and decision graph.
- The long linear “scroll to resolve” sequence.
- The scroll progress rail.
- Generic batch fade-up reveals.
- Decorative telemetry and instrument framing unless later browser evidence proves a necessary role.

---

## Explicitly Deferred Decisions

- The final evidence-index inventory and inclusion hierarchy.
- The authoritative proof artifact for each retained professional claim.
- Reconciliation of the Maritime SAR displayed metrics with their source run.
- The first prototype chapter and its exact evidence.
- Final destination count and petal mapping.
- Exact viewport and runtime admission thresholds.
- Accessible mystery labels for petals.
- Mute persistence across reloads or visits.
- Whether and how five-element identities apply.
- Final browser-tuned timing, imagery, typography, fragments, and audio parameters.

These decisions remain downstream work and must not be silently inferred.

---

## Next Steps

1. Create a focused Trigger Map from the approved brief and existing documentation.
2. Define Mixed-mode UX scenarios: screen flow for direct evidence access and storyboard/state treatment for the cinematic shell.
3. Design and specify the Must vertical slice in this order:
   - evidence index;
   - capability gate and failure states;
   - dark pool and lotus hub;
   - shared transition and one chapter;
   - return, retrieval, revisit, and Escape behavior.
4. Implement one approved slice item at a time.
5. Run acceptance testing against the canonical SPEC in real desktop and bypass/mobile browser contexts.

---

_Generated by Whiteport Design Studio_


# Simplified Project Brief Inputs

**Project:** Portfolio  
**Prepared for:** WDS Phase 1 simplified brief  
**Status:** Evidence pack only; not the approved Product Brief  
**Canonical contract:** `../specs/spec-hero-signal-system/SPEC.md` and `experience-rules.md`

This document separates source-backed facts from proposed brief wording. Proposed wording must be confirmed or changed by the user before it is written into `A-Product-Brief/project-brief.md`.

## Scope

### Evidence-backed facts

- This is a brownfield transformation of the active Vite, React, GSAP, and React Three Fiber portfolio under `src/`.
- It is a full information-architecture and navigation redesign, not a bounded hero effect or a small visual polish pass.
- The product has two coordinated routes:
  - a desktop cinematic route for admitted wide-screen, fine-pointer, motion-capable, sufficiently capable contexts;
  - a complete, restrained evidence index for professional fast access and for all bypass or failure contexts.
- The cinematic route consists of a dark-pool opening, an unlabeled data-variable lotus hub, a reusable full transition, short evidence chapters, session-only retrieval state, return and revisit behavior, hold-to-accelerate, and a hold-Escape exit.
- The Must delivery is one vertical slice: complete evidence index, capability gate, dark pool, variable lotus, one chapter, complete transition and return, hold-Escape exit, and session-only retrieval state.
- Expansion to the final destination set begins only after the vertical slice is validated in a real browser.
- The retired Framer experiment is outside the implementation scope.

### Proposed brief wording

> Transform the existing portfolio into a two-route web experience. Suitable desktop visitors can enter a calm, nonlinear Lotus Evidence Experience where they discover an unlabeled lotus, choose a petal, view one short evidence-backed chapter, and return with visible session progress. Every other visitor receives a complete professional evidence index directly. The first delivery proves this architecture with one validated cinematic chapter rather than building the full destination set.

## Challenge or Opportunity

### Evidence-backed facts

- The current portfolio is a coherent single-page cinematic site, but it is organized around one long linear scroll sequence.
- The current architecture combines page content, media queries, pointer input, GSAP choreography, and the R3F bridge in a 610-line `App.jsx`; it has no explicit route or experience state machine.
- The current mobile route still loads a canvas and a long cinematic scroll sequence, which conflicts with the requirement that touch-first and narrow contexts receive the evidence index directly.
- Reduced motion avoids WebGL initialization but still shows a static version of the old narrative instead of routing to the complete evidence index.
- When WebGL is unavailable, the current page leaves a blank scene and reports renderer errors instead of failing safely to the index.
- The current evidence sections are professionally useful because they place claims beside proof, limitations, artifacts, and direct links.
- The opportunity is to make the user's intended working style tangible: calm multi-perspective exploration, delayed commitment, and convergence on evidence-backed conclusions.
- The main product tension is intentional mystery and self-directed exploration versus professional visitors' need for quick, complete, credible evidence.

### Proposed brief wording

> The current site demonstrates strong cinematic craft but forces visitors through a linear experience and does not safely separate capable desktop contexts from mobile, reduced-motion, constrained, or WebGL-failed contexts. The redesign should express thoughtful exploration and evidence-based convergence without hiding or delaying professional proof. The opportunity is to make the cinematic route memorable while making the evidence index faster, clearer, and more reliable than the current fallback behavior.

## Design Goals

### Evidence-backed facts

#### Functional goals

- Route bypass contexts to the evidence index before cinematic code, 3D assets, or audio initialize.
- Let an admitted desktop visitor discover and open the lotus without instructions or puzzle framing.
- Support a variable number of usable, unlabeled, unranked, freely ordered, keyboard-focusable petals.
- Present a short chapter containing one problem, one visual decision moment, one credible artifact or metric, one honest limitation, and one clear return.
- Use one transition grammar—capture, pull, transit, reconstruction, settle—for entry, return, and revisit.
- Let pointer hold accelerate the whole transition to roughly 2x without skipping phases.
- Restore hub orientation and visible session-only retrieval state after return; keep retrieved petals revisitable.
- Provide a cancellable hold-Escape exit to the evidence index.
- Keep the complete evidence index accessible without motion, WebGL, or audio.

#### Experience goals

- Feel calm, deliberate, mysterious, self-directed, and carefully rehearsed.
- Represent a thinker who explores competing paths and converges on credible evidence.
- Stop atmospheric spectacle when chapter evidence becomes readable.
- Preserve orientation and comfort with restrained peripheral force, blur, distortion, and camera impact.
- Avoid game-trailer, cosmology, intelligence-awakening, decorative-tech-demo, or copied-portal treatment.

#### Professional goals

- Keep claims beside proof, honest limitations, normal project anchors, direct repository links, CV, email, and LinkedIn access.
- Make the evidence index the complete professional portfolio, not a reduced fallback notice.
- Ensure nonlinear cinema never blocks the fastest route to credible evidence.

### Proposed brief wording

> The design should create one memorable desktop ritual that communicates calm exploration and evidence-based thinking, while preserving a complete and direct professional route. It should make free choice, return, and accumulated understanding legible without labels or recommendations. Once evidence appears, readability must take priority over spectacle. The system should remain coherent and useful when motion, WebGL, or audio are unavailable.

## Constraints

### Evidence-backed facts

#### Technical

- Build only in the active Vite, React, GSAP, and React Three Fiber application under `src/`.
- Keep at most one primary real-time canvas.
- Run the capability gate before importing or initializing cinematic code, scene assets, or audio.
- Touch-first, narrow-screen, reduced-motion, constrained, and WebGL-failed contexts must bypass the cinematic route.
- Cinematic state is in memory for the current page visit; reload or a new visit clears retrieval progress.
- Individual chapters do not receive shareable public URLs.
- Petal count must remain data-variable.
- Existing code has no router, application state library, automated test framework, analytics, audio system, error boundary, or dedicated capability library.
- The existing production cinematic chunk is large enough to make pre-load gating important.

#### Interaction and accessibility

- Hidden destinations cannot be previewed, labeled, ranked, recommended, or ordered.
- Hover cannot carry essential information.
- Petals need legible default, pointer, keyboard-focus, active, and retrieved states without revealing destination identity.
- Reduced motion receives a deliberately complete evidence-index route, not a near-zero-duration cinematic version.
- Audio starts only after deliberate interaction, remains optional, and cannot carry essential meaning.
- Entry, return, and revisit always play the complete transition; acceleration changes rate only.

#### Delivery

- The Must scope is one bounded vertical slice.
- Final destination mapping, chapter content, and five-element identities remain deferred.
- The evidence index and evidence inventory must be established before petal mapping.
- Browser evidence at desktop and mobile/bypass sizes is the primary validation source.
- No timeline, deadline, or budget constraint is stated in the supplied artifacts.

### Proposed brief wording

> Work within the existing React, GSAP, and React Three Fiber stack. Protect performance with a pre-load capability gate, one lazy-loaded canvas, and a deliberate evidence-index fallback. Preserve accessibility and professional access as route-level requirements, not cleanup work. Limit the first implementation to the complete evidence index and one isolated cinematic vertical slice. Do not decide the final petal map or expand the experience until browser validation and the portfolio evidence inventory support those choices.

## Known Audiences

### Evidence-backed facts

- The contract repeatedly identifies professional visitors who need complete, credible evidence quickly.
- A capable desktop visitor may choose the exploratory cinematic route.
- Touch-first, narrow-screen, reduced-motion, constrained-runtime, and WebGL-failed visitors must receive the evidence index directly.
- The current evidence includes project claims, proof notes, limitations, repository links, a CV, email, and LinkedIn.
- The supplied artifacts do not identify confirmed professional audience segments by role, seniority, industry, hiring stage, or intent.

### Proposed brief wording

> The portfolio serves professional visitors who need to assess the owner's work and evidence. Some capable desktop visitors may engage with a slower exploratory experience; visitors who need speed or cannot use the cinematic route receive the complete evidence index immediately.

This wording is intentionally broad. Specific segments such as recruiters, technical hiring managers, engineering leaders, research collaborators, clients, or peers require user confirmation.

## Measurable Success Signals

### Evidence-backed facts

The existing contract defines demonstrable behavioral acceptance signals:

- An admitted desktop visitor can discover the lotus through unguided pointer play.
- A variable lotus renders usable unlabeled petals with keyboard-focus and retrieved states.
- A visitor can enter one complete evidence chapter and return without losing orientation.
- Entry, return, and revisit preserve every transition phase.
- Holding the primary pointer accelerates the transition without skipping phases or jumping.
- Holding Escape completes after about one second; early release cancels without changing route or progress.
- Retrieved state is visible, freely ordered, revisitable, and reset by reload.
- The chapter becomes readable when assembly completes and works without audio.
- No audio starts before deliberate interaction; a mute control remains available.
- Touch, narrow, reduced-motion, constrained, and WebGL-failed contexts receive the evidence index without cinematic initialization.
- The evidence index contains the agreed complete portfolio inventory, claims beside proof, normal anchors, and direct evidence links.
- The changed experience must be inspected in real browsers at desktop and mobile/bypass sizes, with console errors, stale triggers, duplicate listeners or canvases, keyboard behavior, reduced motion, and failure paths checked.

### Proposed brief wording

> The first slice succeeds when every eligible desktop journey and every bypass journey can be demonstrated end to end against the canonical acceptance signals, with no blocked evidence access, no unsafe WebGL failure, and no cinematic initialization in bypass contexts. The evidence index must contain the approved claim-to-proof inventory, and the cinematic chapter must become immediately readable after assembly.

### Metrics not yet defined

- Maximum acceptable time for a professional visitor to reach a specific proof item.
- Maximum accepted cinematic load time, frame-time budget, or bundle size.
- Minimum runtime capability threshold for admission.
- User-comprehension targets for the unlabeled lotus and Escape exit.
- Engagement or completion targets for the cinematic route.
- A success criterion for professional outcomes such as contact, interview, collaboration, or repository visits.

## Preservation Boundaries

### Evidence-backed facts

#### Preserve

- Claims paired with proof and honest limitations.
- Repository, CV, email, and LinkedIn anchors.
- Credible local evidence assets, including Maritime SAR imagery.
- A single lazy-loaded R3F canvas.
- Mutable refs for frame-level animation input instead of React state updates per frame.
- `frameloop="demand"` and explicit invalidation.
- The keyboard skip-link principle, adapted to direct evidence-index access.
- Existing typography packages only if browser design work confirms they fit.

#### Replace

- Monolithic `App.jsx` ownership with separate route shell, capability, evidence-index, cinematic, transition, state, controls, and content modules.
- Anchor-only navigation ownership with explicit experience states and a stable index destination.
- Media-query-only fallback logic with a pre-load capability decision.
- Current reduced-motion static hero and mobile low-quality cinema with the direct evidence index.
- Embedded project arrays with a validated evidence data model.
- The hero-specific timeline with a reusable transition controller.
- Unhandled WebGL creation with safe index fallback.

#### Retire

- Screen reticle and probe UI.
- Signal-particle field as the hero.
- Feature stack and decision graph.
- Long linear “scroll to resolve” choreography.
- Scroll progress rail.
- Mobile cinematic scroll route.
- Generic batch fade-up reveals.
- Decorative telemetry and instrument framing unless later design evidence proves a necessary role.

### Proposed brief wording

> Preserve the portfolio's strongest professional evidence patterns and its efficient single-canvas rendering techniques. Replace the page monolith and fallback behavior with explicit route, content, and experience boundaries. Retire the old signal-system hero vocabulary instead of blending it into the Lotus direction.

## Unresolved User Decisions

These are not safe for the brief author to decide without the user:

1. **Primary professional audiences:** Which roles matter most, and what decision is each trying to make?
2. **Professional outcome:** What real-world result should the portfolio optimize for—employment, interviews, research collaboration, freelance work, peer credibility, or another outcome?
3. **Complete evidence inventory:** Which projects, experiments, claims, limitations, artifacts, metrics, repositories, CV details, and contact routes belong in the index?
4. **Prototype chapter:** Which project supplies the first problem, visual decision, artifact or metric, limitation, and evidence links?
5. **Success metrics:** What measurable speed, comprehension, engagement, performance, and professional-outcome targets should supplement the behavioral acceptance tests?
6. **Capability thresholds:** What viewport width, runtime checks, and performance thresholds admit a desktop visitor?
7. **Accessible mystery labels:** What accessible names communicate petal focus and retrieved state without disclosing destination identity?
8. **Mute persistence:** Does mute last only for the current page visit or persist across reloads and later visits?
9. **Final destination map:** What destination count and mapping follow the validated slice?
10. **Five-element identities:** Whether and how they apply after destination mapping is known.
11. **Final browser-tuned direction:** Accepted timing, imagery, fragments, typography, and audio parameters.
12. **Delivery constraints:** Whether there is a deadline, budget, hosting constraint, analytics requirement, or deployment target not present in the supplied artifacts.

## Suggested Confirmation Boundary

The official simplified brief can be drafted after the user confirms or corrects:

- the proposed wording for scope, challenge, design goals, and constraints;
- the primary audience and desired professional outcome;
- whether behavioral acceptance signals are sufficient for Phase 1 or require numeric targets now;
- any missing delivery constraints.

The evidence inventory, prototype chapter content, capability thresholds, and final destination mapping can remain explicit downstream decisions if the user does not want to resolve them during the simplified brief.

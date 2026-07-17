# Lotus Transformation Audit

**Project:** Portfolio  
**Date:** 2026-07-16  
**Contract:** `../specs/spec-hero-signal-system/SPEC.md` and `experience-rules.md`

## Analysis question

Which current content, evidence, components, motion, and technical systems must be preserved, replaced, or retired to implement the Lotus Evidence Experience?

## Scope

### In scope

- Active Vite application under `src/`
- Static portfolio assets under `public/assets/`
- Build and runtime configuration
- Rendered desktop and mobile behavior
- Accessibility, motion, and performance foundations relevant to the new experience

### Out of scope

- Retired Framer experiments
- Final destination mapping and chapter content that the canonical SPEC deliberately leaves unresolved
- Production implementation of the Lotus system during this audit

## Expected output

- Current architecture map
- Preservation, replacement, and retirement matrix
- Technical and experience risks
- Recommended boundary for the first Must vertical slice

## Time box

60–90 minutes. Any unverified area is reported as unresolved rather than guessed.

## Codebase scan

### Root structure

- `src/` — active application source
- `src/App.jsx` — page content, GSAP choreography, pointer behavior, and project evidence
- `src/components/SignalScene.jsx` — the single React Three Fiber scene
- `src/styles.css` — global visual system, responsive behavior, and reduced-motion layout
- `public/assets/` — CV and Maritime SAR evidence images
- `_bmad-output/` — canonical SPEC, brainstorming output, and WDS artifacts
- `docs/` and `design-artifacts/` — currently contain no project files
- `dist/` — existing production build output
- `output/playwright/` — prior browser-inspection artifacts

The source structure is flat and organized by technical layer rather than feature or journey.

### Technology

- JavaScript ES modules
- React 19.2.7
- Vite 8.1.4
- GSAP 3.15.0 with ScrollTrigger and `@gsap/react`
- React Three Fiber 9.6.1
- Three.js 0.185.1
- Local font packages for Barlow Condensed, Manrope, and IBM Plex Mono

There is no router, application state library, test framework, lint configuration, type system, analytics integration, audio system, or capability-detection library.

### Entry points

1. `index.html` provides the root element, metadata, and keyboard skip link.
2. `src/main.jsx` loads fonts and global CSS, then mounts `App`.
3. `src/App.jsx` owns the complete document and lazy-loads `SignalScene`.
4. `src/components/SignalScene.jsx` creates the only WebGL canvas.

### Build and delivery

- `npm run dev` starts Vite at `127.0.0.1`.
- `npm run build` produces `dist/`.
- `npm run preview` serves the production build.
- No CI/CD or deployment configuration was found.
- The `.git` directory is present but contains no readable repository metadata, so Git status and branch evidence are unavailable in this checkout.

### Initial patterns

- The page is a single long document using anchor navigation.
- Portfolio content is embedded in data arrays inside `App.jsx`.
- Hero animation, input handling, and section reveal logic share one large `useGSAP` block.
- Mutable refs connect DOM input and GSAP progress to the R3F scene without React state on animation frames.
- The WebGL scene uses `frameloop="demand"` and quality-dependent particle counts.
- Reduced motion removes the canvas and sticky choreography, then exposes static content.
- Narrow screens keep the scroll narrative but lower scene quality and remove fine-pointer interaction.

### Immediate scan implications

- Existing project evidence can be extracted into a reusable content model.
- The current lazy-loaded single-canvas approach is a useful performance precedent.
- The current `App.jsx` cannot safely absorb the Lotus state machine, capability gate, evidence index, and transition system without being split into feature boundaries.
- The current mobile behavior conflicts with the new contract: it still runs a long cinematic scroll sequence, while the Lotus SPEC requires touch-first and narrow contexts to receive the evidence index directly.

## Summary

The current portfolio is a coherent single-page cinematic site, but its architecture is optimized for one linear hero sequence rather than the Lotus Evidence Experience. Preserve the evidence-first content, direct proof links, single-canvas discipline, lazy loading, mutable animation refs, and demand-based rendering; replace the page monolith, routing logic, hero choreography, and fallback behavior with a pre-load capability gate, evidence-index route, explicit experience state machine, and bounded cinematic feature modules.

The Must vertical slice should not be implemented by extending the current `App.jsx`. The safest path is to first extract portfolio evidence into data, build the complete evidence index, then place a capability gate in front of a separately lazy-loaded cinematic route.

## Current architecture

```mermaid
graph TD
    HTML["index.html"] --> Main["main.jsx"]
    Main --> App["App.jsx"]
    App --> Chrome["Header + progress rail"]
    App --> Hero["Sticky hero DOM"]
    App --> Evidence["Selected work + laboratory + contact"]
    App --> Media["Media-query state"]
    App --> GSAP["GSAP + ScrollTrigger orchestration"]
    App -. lazy render .-> Scene["SignalScene.jsx"]
    GSAP --> Refs["Progress + probe mutable refs"]
    Refs --> Scene
    Scene --> Canvas["One R3F Canvas"]
    Canvas --> Particles["SignalParticles"]
    Canvas --> Target["DetectionTarget"]
    Canvas --> Stack["FeatureStack"]
    Canvas --> Graph["DecisionGraph"]
```

### Component map

| Component or module | Responsibility | Size and coupling |
| --- | --- | --- |
| `index.html` | Metadata, root mount, skip link | Small and stable |
| `main.jsx` | Font imports and React mount | Small and stable |
| `App.jsx` | All content, page layout, media queries, GSAP timelines, pointer input, section reveals, and R3F bridge | 610 lines; highest fan-out and primary coupling risk |
| `SignalScene.jsx` | Canvas setup, motion smoothing, particles, target, feature stack, graph, and camera | 469 lines; internally cohesive but tied to the old hero grammar |
| `styles.css` | Global tokens, page layout, all component styling, responsive rules, and reduced-motion composition | 1,050 lines; selectors are coupled to the single-page DOM |
| `projects` and `experiments` arrays | Portfolio claims, proof labels, limitations, and repository links | Useful content source but embedded in presentation code |

### Architectural layers actually present

| Layer | Current location | Finding |
| --- | --- | --- |
| Presentation | `App.jsx`, `styles.css` | Contains the complete page and all content |
| Interaction orchestration | `App.jsx` `useGSAP` block | Scroll, pointer, lifecycle, and reveal behavior are combined |
| Real-time rendering | `SignalScene.jsx` | Reads mutable refs and renders one demand-driven WebGL scene |
| Content/data | Arrays inside `App.jsx` | No independent schema or inventory |
| Routing/state machine | None | Anchor navigation only; no explicit experience states |
| Capability/failure handling | Partial media queries | Reduced motion is handled; touch, width, runtime, and WebGL failure are not gated |
| Tests/observability | None | No automated tests, analytics, error boundary, or performance instrumentation |

## Runtime data flows

### Normal page load

```mermaid
sequenceDiagram
    participant Browser
    participant App
    participant Lazy as React.lazy
    participant R3F
    participant WebGL

    Browser->>App: Mount page
    App->>App: Evaluate motion, pointer, and width media queries
    App->>Lazy: Render SignalScene when reduced motion is false
    Lazy->>R3F: Import cinematic chunk
    R3F->>WebGL: Create renderer and canvas
    WebGL-->>App: Scene available, or uncaught renderer error
```

The current flow checks reduced motion before rendering the scene, but it does not check touch-first input, width as a route decision, runtime capacity, or WebGL availability before importing the cinematic chunk.

### Scroll-driven hero

1. ScrollTrigger converts document scroll into hero progress.
2. `App.jsx` writes progress, target position, velocity, and speed into mutable refs.
3. `App.jsx` requests a scene invalidation.
4. `FrameController` damps those inputs into shared motion values.
5. Camera, particles, target, feature stack, and graph read the shared motion ref.
6. The canvas requests frames only while values are moving.

This is the strongest reusable technical pattern in the current implementation.

### Pointer response

1. Fine-pointer movement is normalized against the hero bounds.
2. Velocity and speed are written into `probeRef`.
3. GSAP `quickTo` updates the DOM reticle.
4. The same values disturb the R3F field.
5. Pointer leave, cancel, or window blur returns the probe to the current scroll anchor.

The shared input-state concept can be preserved, but the reticle and current scene objects are rejected by the new contract.

### Reduced motion

1. `prefers-reduced-motion` prevents `SignalScene` from rendering.
2. GSAP choreography is skipped.
3. CSS changes the sticky hero into three static stacked beats.

This prevents WebGL initialization, but it is not the required evidence-index bypass.

### Portfolio evidence

1. Evidence claims and links live in the `projects` and `experiments` arrays.
2. `ProjectBand` renders the three primary project records.
3. Laboratory entries render as direct repository links.
4. Contact links and the CV remain ordinary anchors.

This content should become the seed of the evidence-index inventory.

## Dependencies and coupling

- `App.jsx` has high fan-out: React, GSAP, ScrollTrigger, media queries, DOM listeners, page content, CSS selectors, and the R3F bridge.
- `styles.css` has high selector coupling to the exact DOM structure and class names in `App.jsx`.
- `SignalScene.jsx` depends only on React, R3F, Three.js, and the ref contract supplied by `App`.
- There are no circular JavaScript imports.
- The runtime has no backend or API integration. External dependencies are ordinary GitHub, LinkedIn, email, and CV links.
- React state is kept out of animation frames. Mutable refs and `frameloop="demand"` reduce re-render and GPU cost.
- The cinematic chunk is isolated through `React.lazy`, but the production build still reports it as approximately 889 kB minified and 237 kB gzipped.

## Browser evidence

The site was built with:

```text
node node_modules/vite/bin/vite.js build --configLoader runner
```

The normal `npm run build` command could not write Vite's temporary config bundle inside the existing `node_modules/.vite-temp` directory in this sandbox. The runner-loader build succeeded with 42 modules transformed.

| Context | Direct browser result | Contract implication |
| --- | --- | --- |
| Desktop, 1440×900, fine pointer | All three hero beats render; pointer response works; one WebGL canvas; skip link works | Current cinematic runtime is functional |
| Touch mobile, effective 360×732 | One canvas loads; hero is about 2,050 px tall; navigation is hidden; cinematic scroll remains active | Violates touch/narrow evidence-index bypass |
| Reduced motion, 1440×1000 | Zero canvases; all three beats become static; no console errors | Good low-motion foundation, wrong destination |
| WebGL disabled | Page text remains, but canvas is blank and four renderer errors occur | Violates safe WebGL-failure routing |

### Visual observations

- Desktop typography and hero hierarchy are strong and readable.
- The scan and decision beats remain legible while the scene is active.
- Mobile composition is visually deliberate, but it still delays portfolio evidence behind the cinematic sequence.
- Reduced motion removes the scene successfully, but the phrase “Scroll to resolve” remains and the page still carries the old narrative.
- The current evidence sections are more professionally useful than the cinematic hero because they pair claims with proof notes and direct links.

### Console findings

| Finding | Severity | Meaning |
| --- | --- | --- |
| Missing `/favicon.ico` | Low | Avoidable 404 |
| `THREE.Clock` deprecation | Low | Dependency-level warning |
| Repeated GSAP `x/y not eligible for reset` | Medium | Cleanup/revert behavior is not fully clean after interaction and navigation |
| WebGL renderer creation errors when WebGL is unavailable | High | No safe failure gate or error boundary |

## Preservation matrix

### Preserve

| Existing asset or pattern | Why |
| --- | --- |
| Claims beside proof and honest limitation notes | Directly matches the evidence-index contract |
| Repository, CV, email, and LinkedIn anchors | Stable professional access without animation |
| Maritime SAR evidence imagery and other credible local artifacts | Useful inputs for chapters and the index |
| Single primary real-time canvas | Matches the project performance guardrail |
| Lazy-loaded cinematic module | Useful only after the new capability gate passes |
| Mutable refs for animation-frame state | Avoids React state churn during real-time motion |
| `frameloop="demand"` and explicit invalidation | Strong performance pattern |
| Event-listener cleanup structure | Correct direction, though GSAP reset warnings still need repair |
| Keyboard skip-link principle | Preserve as direct index access appropriate to the new shell |
| Existing typography packages | Reuse if browser design work confirms they fit the Lotus direction |

### Replace

| Current system | Replacement |
| --- | --- |
| One monolithic `App.jsx` | Route shell plus separate capability, evidence, cinematic, transition, and content modules |
| Anchor-only route ownership | Explicit in-memory experience state with a stable evidence-index destination |
| Media queries embedded inside the hero | Pre-load capability decision before cinematic import |
| Current reduced-motion static hero | Direct evidence-index route |
| Current touch/mobile low-quality cinema | Direct evidence-index route |
| Implicit scroll progress as the only experience state | Explicit states: gate, dark pool, hub, transition, chapter, return, index |
| Embedded project arrays | Validated portfolio evidence data model |
| One hero-specific timeline | Reusable authored transition controller with rate-only acceleration |
| No WebGL failure handling | Capability probe and safe index fallback |

### Retire

| Current behavior or object | Reason |
| --- | --- |
| Screen reticle and probe UI | Explicitly rejected as a separate hero effect |
| Signal-particle field as the hero | Explicitly rejected direction |
| Feature stack | Explicitly rejected direction |
| Decision graph | Explicitly rejected direction |
| Generic batch fade-up reveals | Conflicts with the active motion guardrails |
| Long linear “scroll to resolve” hero | Replaced by nonlinear dark-pool discovery and stable index access |
| Mobile cinematic scroll route | Explicit non-goal |
| Scroll progress rail | Implies linear progress and does not fit free-order petals |
| Decorative telemetry and instrument framing | Does not carry required evidence or Lotus state; reconsider only if later design work proves a role |

## Target architecture

```mermaid
graph TD
    Entry["Application entry"] --> Gate["Capability gate"]
    Gate -->|bypass| Index["Evidence index"]
    Gate -->|admit| LazyCinema["Lazy cinematic route"]

    Content["Portfolio evidence data"] --> Index
    Content --> Chapters["Chapter data"]

    LazyCinema --> Machine["Experience state machine"]
    Machine --> Pool["Dark pool"]
    Machine --> Hub["Lotus hub"]
    Machine --> Transition["Shared transition controller"]
    Machine --> Chapter["One readable chapter"]
    Machine --> Escape["Hold-Escape controller"]
    Machine --> Session["In-memory retrieval set"]

    Pool --> Canvas["One R3F canvas"]
    Hub --> Canvas
    Transition --> Canvas
    Chapters --> Chapter
    Escape --> Index
    Session --> Hub
```

### Required module boundaries

- `content/portfolioEvidence` — complete claim-to-proof inventory
- `capabilities/decideExperienceRoute` — reduced motion, pointer, viewport, WebGL, and accepted runtime thresholds
- `evidence-index/` — complete low-motion professional route
- `cinematic/experienceMachine` — explicit state and permitted transitions
- `cinematic/LotusScene` — the single lazy-loaded R3F canvas
- `cinematic/transitionController` — capture, pull, transit, reconstruction, settle, and rate control
- `cinematic/retrievalState` — in-memory set scoped to the page visit
- `controls/escapeHold` — cancellable one-second exit
- `chapters/` — data-driven chapter presentation and return action

## Risks and technical debt

| Risk | Severity | Location | Impact |
| --- | --- | --- | --- |
| Cinematic code loads on touch and narrow contexts | High | `App.jsx` media-query/render logic | Violates CAP-1 and wastes mobile resources |
| WebGL failure has no safe route | High | `SignalScene` render path | Blank scene plus runtime errors |
| Complete evidence index does not exist | High | Content architecture | The professional fast path is missing |
| Page, content, motion, and scene orchestration are coupled | High | `App.jsx` | Lotus states would make the component fragile and hard to test |
| No explicit experience state machine | High | Application-wide | Entry, return, revisit, acceleration, and escape behavior cannot be verified reliably |
| Final content inventory is unresolved | High | SPEC open questions | Destination mapping and chapter data must remain blocked |
| No automated tests | Medium | Repository | Capability and state regressions would be easy to miss |
| Large cinematic chunk | Medium | Production build | Makes pre-load gating essential |
| GSAP reset warnings | Medium | `App.jsx` lifecycle | Risk of stale transforms or noisy development diagnostics |
| CSS coupled to one DOM tree | Medium | `styles.css` | Makes incremental replacement harder |
| Missing favicon | Low | `index.html` / `public` | Console noise only |

## Prioritized recommendations

1. **Create the complete portfolio evidence inventory** — highest priority, design prerequisite.
   - Extract current projects, experiments, proof labels, limitations, assets, and links into a content artifact.
   - Verify which claims have credible proof and identify missing evidence.
   - Do not map petals until this inventory is approved.

2. **Create the simplified WDS brief and focused trigger map.**
   - Use the canonical SPEC and this audit as existing documentation.
   - Define professional visitor groups, success measures, preservation boundaries, and the tension between exploration and fast evidence access.

3. **Define the complete UX scenarios before coding.**
   - Capability bypass to index
   - Dark-pool discovery
   - Lotus opening and keyboard-capable petal choice
   - Chapter entry, readability, and return
   - Revisit and session retrieval state
   - Hold-Escape completion and cancellation
   - Completed-center convergence

4. **Build the evidence index before the cinematic route.**
   - This closes the largest professional-access risk.
   - It becomes the safe fallback for mobile, reduced motion, constrained runtime, and WebGL failure.

5. **Implement the capability gate before importing cinematic code.**
   - Fail closed to the index.
   - Keep exact width and runtime thresholds configurable until browser validation resolves them.

6. **Introduce the cinematic route as a separate lazy feature.**
   - Do not extend the current `App.jsx`.
   - Keep one canvas and preserve the demand-driven render/ref pattern.

7. **Implement one Must vertical slice only.**
   - Dark pool → variable lotus → one petal → full transition → one chapter → full return.
   - Include retrieval state, hold acceleration, and Escape exit in the same validation boundary.

8. **Add acceptance coverage around the contract.**
   - Unit-test route decisions and state transitions.
   - Browser-test desktop, touch/narrow, reduced motion, and WebGL failure.
   - Check keyboard focus, cancellation, reload reset, console errors, duplicate listeners, and canvas count.

9. **Use Phase 8 only after the transformed experience is live.**
   - Later browser evidence and user feedback can drive focused Kaizen cycles.

## Recommended first delivery boundary

The first delivery is not “build the lotus hero.” It is:

1. approved evidence inventory;
2. complete evidence index;
3. pre-load capability gate;
4. one isolated cinematic vertical slice;
5. acceptance checks for every bypass and failure path.

Expansion to the final destination set remains blocked until the vertical slice is validated in a real browser and the destination/content mapping is approved.

## Verification status

- Production build: passed with Vite runner config loader
- Desktop browser: inspected at opening, scan, and decision states
- Fine-pointer interaction: inspected
- Keyboard skip link: inspected and working
- Mobile coarse-pointer route: inspected; contract conflict confirmed
- Reduced-motion route: inspected; no canvas, but contract conflict confirmed
- WebGL failure: inspected; unsafe failure confirmed
- Normal desktop performance profiling: not performed in this audit
- Real user comprehension or preference testing: not performed

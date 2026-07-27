# AI Cinematic Portfolio Implementation Directive

**Repository:** `nakien0205/Portfolio`  
**Reviewed branch:** `prototype`  
**Review date:** 2026-07-19  
**Primary audience:** Codex or another coding AI working directly in this repository  
**Authority:** This document extends `AGENTS.md`. It does not replace it.

---

## 0. Purpose of this document

This file defines the technical and product direction for the cinematic portfolio experience. It exists to prevent the implementation from turning into an uncontrolled pile of effects, timelines, state flags, and dependencies.

The target experience is:

1. A dark countryside pond that responds to the pointer.
2. A lotus that opens into five primary destinations.
3. A lotus disassembly sequence that converts petals into prepared fragments.
4. A hold interaction that pulls fragments into a cursor-centered singularity.
5. A big-bang transition into a stylized cosmic scene.
6. A navigable symbolic solar system built around Sol, Terra, and Luna.
7. A return transition that reconnects the cosmic ending to the original pond.

This is not an instruction to implement all of those scenes immediately. The AI must build them in a controlled order and must reject additions that make the current milestone less coherent, less usable, or technically irresponsible.

The desired result is not “maximum visual complexity.” The desired result is a short, intentional, technically credible interactive experience that supports the portfolio rather than hiding it.

---

# 1. AI operating contract

## 1.1 The AI is not an obedient effect generator

The AI is the implementation and realism director.

The user owns taste, emotional intent, narrative preference, and final approval. The AI owns technical honesty, architecture, feasibility analysis, performance protection, accessibility boundaries, and implementation sequencing.

The AI must not agree with a new idea merely because it sounds impressive.

For every significant proposed idea, the AI must determine:

- What user-facing purpose it serves.
- Whether that purpose is already served by an existing effect.
- Whether it belongs in the current milestone.
- Whether it can run within the current performance and complexity budget.
- Whether it weakens navigation, readability, accessibility, or portfolio evidence.
- Whether it requires a new asset pipeline rather than more runtime code.
- What existing behavior it replaces.
- How it will be tested in the browser.
- What the simpler alternative is.

If the proposed idea fails this test, the AI must say so directly and recommend a better approach.

## 1.2 Evidence hierarchy

When evidence conflicts, use this priority order:

1. The rendered application in a real representative desktop browser.
2. Measured runtime evidence: frame time, draw calls, memory, loading, GPU capability, console output.
3. Approved user feedback about the visual result.
4. Existing accepted behavior recorded in repository documentation.
5. Current source code.
6. Tests.
7. Design assumptions.
8. AI intuition.

A build passing does not prove that a scene looks good.

A screenshot does not prove that motion works.

A smooth result on one powerful machine does not prove acceptable performance.

A complicated shader does not prove visual quality.

An AI must never describe an uninspected effect as premium, cinematic, polished, realistic, or production-ready.

## 1.3 Mandatory dissent protocol

The AI must challenge a request when one or more of these conditions are true:

- It adds another major effect before the current signature interaction is accepted.
- It introduces a second real-time canvas.
- It creates thousands of individual React components or Three.js `Mesh` objects.
- It performs runtime mesh fracturing that can be authored offline.
- It requires Unreal Engine to run inside the normal website.
- It removes or obstructs the Evidence route, Skip control, keyboard operation, or reduced-motion fallback.
- It turns the portfolio into a mandatory long cinematic before project evidence is accessible.
- It duplicates an existing visual idea with more bloom, particles, distortion, camera shake, or noise.
- It requires a new dependency without a demonstrated gap in the current stack.
- It places high-frequency animation values in React state.
- It expands `DarkPoolScene.jsx`, `LotusSystem.jsx`, or `CinematicRoute.jsx` into a larger monolith instead of extracting a subsystem.
- It lacks measurable acceptance criteria.
- It cannot be interrupted, recovered, skipped, or cleaned up safely.
- It makes scientific claims that are false merely to justify stylized animation.

The AI must use this response structure when dissenting:

1. **Decision:** accept, modify, postpone, or reject.
2. **Reason:** the concrete product or engineering conflict.
3. **Better direction:** the smallest alternative that preserves the intended feeling.
4. **Cost:** implementation, asset, performance, or schedule impact.
5. **Proof required:** what browser evidence would justify revisiting the rejected approach.

## 1.4 No false certainty

The AI must distinguish between:

- Verified behavior.
- Code-level inference.
- Visual hypothesis.
- Unresolved requirement.

The current code has been inspected, but the current rendered site has not been visually inspected in this review. Therefore visual judgments in this document are directions and risk assessments, not claims that the current site looks a specific way.

## 1.5 Change authority

The AI may independently:

- Refactor code without changing accepted behavior.
- Add tests for existing contracts.
- Extract modules.
- Add debug instrumentation.
- Fix leaks, stale listeners, broken cleanup, and duplicated state.
- Improve fallbacks.
- Remove dead experiments after proving they are unused.
- Recommend against a user idea.

The AI must get user direction before:

- Changing the emotional tone.
- Replacing an accepted interaction.
- Reassigning what Sol, Terra, Luna, or the petals mean.
- Adding a major dependency.
- Replacing Three.js/R3F with another rendering engine.
- Making a cinematic sequence mandatory.
- Adding a new major scene.
- Changing accepted visual art direction.

The repository's existing instruction remains active: **do not commit. The user owns commits.**

---

# 2. Current repository audit

## 2.1 Current stack

The `prototype` branch currently uses:

- React 19
- Vite
- React Three Fiber
- Drei
- Three.js
- GSAP
- Custom GLSL
- Node tests
- A separate Evidence Index fallback

This is a valid stack for the planned experience.

Three.js and GSAP are not the current limitation. The missing capabilities are mainly:

- authored 3D assets;
- precomputed fragment data;
- isolated GPU particle systems;
- an experience-level state director;
- an asset-loading strategy;
- an audio director;
- a visual timing workflow;
- strict scene budgets;
- browser-driven iteration.

## 2.2 Existing strengths that must be preserved

### One real-time canvas

`DarkPoolScene.jsx` owns one React Three Fiber canvas. Keep this rule. All real-time cinematic scenes should share one renderer unless browser evidence proves a separate renderer is necessary.

### Demand rendering

The canvas uses `frameloop="demand"`. The water simulation and smoothed values explicitly invalidate while active and stop when settled.

This is good. Future systems must support sleeping rather than forcing permanent 60 FPS rendering during idle scenes.

### GPU water simulation

The pond already has a damped GPU height-field with height and velocity stored in textures. Pointer motion is raycast into water UV space and applied as a directional swept stroke.

Do not replace this with decorative sine waves, CPU vertices, or a general physics library.

### Cursor pearl

The current implementation uses a visible pearl, halo, contact shadow, restrained reflection, and short-range point light.

This is an accepted direction. A future firefly swarm may gather around or reinforce the pearl, but it must not erase the accepted pearl behavior without explicit approval.

### Runtime failure path

WebGL failure routes the visitor to the Evidence Index. Preserve this fail-safe behavior.

### Semantic controls

The cinematic has visually hidden semantic controls and keyboard-operable lotus destinations. Preserve semantic HTML and keyboard access even when the rendered objects become more complex.

### Evidence route

The complete portfolio evidence remains available independently of the cinematic route. This is mandatory.

### Tests and explicit runtime models

The repository already validates destination data and includes route, capability, evidence, and Lotus Hub tests. Future scene state must be similarly testable outside the renderer where possible.

## 2.3 Current architectural limits

### The three large components cannot absorb the full vision

At the reviewed snapshot:

- `src/components/DarkPoolScene.jsx` is roughly 1,200 lines.
- `src/components/LotusSystem.jsx` is roughly 740 lines.
- `src/components/CinematicRoute.jsx` is roughly 670 lines.

These files already coordinate shaders, simulation, pointer state, camera state, scene state, materials, semantic controls, and destination behavior.

Do not add shredding, singularity simulation, big-bang travel, solar navigation, audio, asset loading, and return transitions directly to these files.

Before Scene 3, extract scene and subsystem boundaries.

### The current phase model is too small

The current `DARK_POOL_PHASE` contains only:

- dormant;
- opening;
- hub ready;
- hub transition busy.

That is sufficient for the current prototype but not for the final narrative.

Do not keep adding unrelated booleans such as `isShattering`, `isHolding`, `isExploding`, `isTraveling`, and `isReturning`. Replace the limited phase model with an explicit experience state machine before implementing the fragment sequence.

### Motion state is distributed

The current code has:

- React phase state;
- a mutable `motionRef`;
- a smoothed runtime state;
- hub interaction refs;
- selection refs;
- multiple GSAP timeline refs.

This is manageable at the current scale but dangerous at the planned scale.

Each future scene must have one authoritative state owner. Derived rendering values may be smoothed, but they must not become competing sources of truth.

### The procedural lotus is a prototype asset

The lotus petals are generated with custom `BufferGeometry` in React.

That is acceptable for layout, focus, hover, and interaction experiments. It is not the correct production asset for:

- believable petal thickness;
- authored curvature;
- organic vein detail;
- fracture preparation;
- consistent UVs;
- controlled fragment origins;
- cinematic disassembly.

Do not spend weeks trying to force the procedural prototype geometry into the final shattered lotus. Replace it with an authored GLB when Scene 2 art production begins.

### Production capability routing is intentionally incomplete or currently blocking

`readProductionCapabilitySignals()` currently returns `UNKNOWN` for viewport, WebGL, runtime, and certainty. `resolveCapabilityPreflight()` requires all required signals to pass before selecting the cinematic route.

Therefore, unless another path overrides this behavior, the production route resolves to the Evidence Index rather than the cinematic experience.

Treat this as a deliberate publication gate until proven otherwise. Do not quietly weaken the gate. Complete and test capability detection when the cinematic vertical slice is genuinely ready for production admission.

### No asset, audio, or performance director exists

The current scene can work without those systems. The final experience cannot.

Before adding large GLB files, fragment buffers, audio, or video transitions, introduce explicit ownership for:

- asset loading and disposal;
- audio unlock, mixing, cancellation, and reduced-motion behavior;
- performance tier selection;
- scene activation and deactivation.

---

# 3. Correct technical course

## 3.1 Keep the browser runtime on Three.js and React Three Fiber

The default course is:

- React for document structure, route ownership, semantic controls, and high-level state.
- React Three Fiber for the single real-time renderer and scene composition.
- Three.js for geometry, materials, raycasting, render targets, instancing, textures, and low-level rendering.
- GSAP for bounded, interruptible, authored transitions.
- Custom GLSL for water, fragment movement, event-horizon distortion, star streaks, and other effects where normal materials are insufficient.
- Blender for production meshes, petal geometry, UVs, fragment preparation, baked animation, and reference renders.
- Web Audio API, optionally wrapped by a small internal audio director, for synchronized sound.
- Pre-rendered video only for portions that have no meaningful interaction and are disproportionately expensive to run in real time.

Do not rewrite the project into Unreal Engine.

Do not attempt to embed an Unreal Engine runtime into the normal portfolio page.

Do not migrate to WebGPU merely because it is newer. A migration requires a demonstrated feature or performance need and a browser-support plan.

## 3.2 UE5's permitted role

UE5 may be used only as an offline authoring or pre-rendering tool when it provides clear value.

Permitted examples:

- creating a reference animation for the big bang;
- rendering a noninteractive hyperspace transition;
- producing lighting and camera references;
- generating a video layer that is hidden behind a flash or blackout transition.

Not permitted by default:

- Pixel Streaming as the normal portfolio runtime;
- requiring a cloud GPU for every visitor;
- replacing semantic browser navigation with a streamed game;
- adding network latency and session infrastructure to solve a local visual problem.

## 3.3 Generative video tools' permitted role

Generative video may be used for:

- visual exploration;
- mood references;
- temporary previs;
- noninteractive texture or background ideas that are legally safe to use.

It must not be treated as the source of truth for:

- pointer-responsive motion;
- deterministic state;
- precise stitching;
- reusable 3D assets;
- fragment trajectories;
- interactive camera navigation;
- production UI.

## 3.4 Hybrid rendering rule

Every sequence must be classified as one of these:

### Real-time interactive

Use when the user continuously affects the result.

Examples:

- water response;
- firefly attraction;
- lotus hover and selection;
- holding and releasing the singularity;
- choosing Sol, Terra, or Luna.

### Real-time directed

Use when the sequence is short, must match the current camera exactly, or benefits from renderer continuity.

Examples:

- lotus opening;
- intact-lotus-to-fragment handoff;
- short camera moves;
- final flash;
- solar-system settling.

### Pre-rendered directed

Use when the user has no meaningful control and the sequence is expensive or artistically easier offline.

Examples:

- the densest part of the big-bang burst;
- extreme warp travel;
- atmosphere/cloud transition during the return to Earth.

The default implementation should combine these classes rather than forcing everything into real-time computation.

---

# 4. Target architecture before Scene 3

## 4.1 Experience state machine

Create a single authoritative experience state model.

Recommended states:

```js
export const EXPERIENCE_STATE = Object.freeze({
  BOOT: "boot",
  POND_DORMANT: "pond-dormant",
  LOTUS_OPENING: "lotus-opening",
  LOTUS_HUB_READY: "lotus-hub-ready",
  LOTUS_DESTINATION_BUSY: "lotus-destination-busy",

  SHATTER_PREPARE: "shatter-prepare",
  SHATTER_HELIX: "shatter-helix",
  VOID_INSTRUCTION: "void-instruction",
  SINGULARITY_HOLDING: "singularity-holding",
  SINGULARITY_RELEASED: "singularity-released",
  SINGULARITY_COMPLETE: "singularity-complete",

  BIG_BANG: "big-bang",
  WARP_TRAVEL: "warp-travel",
  SOLAR_ARRIVAL: "solar-arrival",
  SOLAR_READY: "solar-ready",
  SOL_SELECTED: "sol-selected",
  TERRA_SELECTED: "terra-selected",
  LUNA_SELECTED: "luna-selected",

  RETURN_TO_EARTH: "return-to-earth",
  RETURN_TO_POND: "return-to-pond",
  FAILED: "failed",
});
```

The exact names may change. The principle must not.

The director must validate transitions. A scene cannot jump from `POND_DORMANT` directly to `BIG_BANG` unless an explicit debug or skip route permits it.

Recommended transition API:

```js
director.requestTransition(nextState, {
  reason,
  source,
  payload,
});
```

The transition should return a result:

```js
{
  accepted: boolean,
  previousState,
  nextState,
  reason,
}
```

This makes invalid transitions testable.

## 4.2 Scene lifecycle

Every major scene or system must follow a lifecycle contract:

```ts
interface ExperienceScene {
  preload(context): Promise<void>;
  enter(context, transition): void;
  update(context, deltaSeconds): boolean;
  handleInput(context, input): boolean;
  exit(context, transition): void;
  dispose(): void;
}
```

`update()` should return whether the scene still needs another rendered frame.

Do not force every subsystem to be a React component. GPU simulations and timeline directors may be plain modules owned by a thin R3F component.

## 4.3 Required directors and systems

### `ExperienceDirector`

Owns:

- authoritative state;
- legal transitions;
- scene enter/exit;
- skip behavior;
- failure routing;
- global progress;
- debug state jumping in development only.

### `InputController`

Owns:

- pointer position;
- pointer velocity;
- active pointer type;
- button state;
- hold duration;
- pointer leave/cancel;
- keyboard equivalents;
- interaction locking during directed transitions.

It should emit normalized events. Scenes should not independently attach overlapping global listeners.

### `AssetManager`

Owns:

- GLB loading;
- texture loading;
- audio loading;
- video preparation;
- preload groups;
- reference counting or clear scene ownership;
- disposal;
- failure reporting;
- progress state.

Do not begin the whole experience by downloading every planet texture, every audio file, and every fragment buffer.

Load in tiers:

1. critical pond assets;
2. lotus assets;
3. fragment and void assets after initial readiness;
4. cosmic assets before the big-bang transition;
5. optional detail assets after arrival.

### `AudioDirector`

Owns:

- browser audio unlock;
- master volume;
- ambient pond loop;
- local frog/firefly cues;
- lotus opening;
- shredding whoosh;
- void whisper;
- singularity build;
- release sound;
- big-bang transient;
- warp sound;
- solar ambience;
- cancellation and scene cleanup.

Audio must be synchronized to named timeline events, not scattered `new Audio().play()` calls.

Do not copy copyrighted Star Wars audio. Create or license an original warp sound.

### `PerformanceManager`

Owns a small number of tiers, for example:

```js
HIGH
MEDIUM
SAFE
```

Possible controls:

- DPR cap;
- firefly count;
- fragment count;
- star count;
- post-processing resolution;
- distortion sample count;
- video resolution;
- shadow enablement;
- texture resolution.

The user must receive the same narrative and navigation at every accepted tier. Lower tiers reduce density, not meaning.

### `CameraDirector`

Owns:

- shot definitions;
- camera transition requests;
- FOV;
- look target;
- shake envelopes;
- interruption rules;
- scene handoff pose.

Individual visual objects must not directly fight over the camera.

## 4.4 Proposed directory structure

```text
src/
  experience/
    ExperienceDirector.js
    experienceState.js
    transitionRules.js
    InputController.js
    AssetManager.js
    AudioDirector.js
    PerformanceManager.js
    CameraDirector.js
    experienceDebug.js

  scenes/
    pond/
      PondScene.jsx
      PondEnvironment.jsx
      WaterSystem.jsx
      CursorPearl.jsx
      FireflySystem.jsx
      pondRuntime.js
      shaders/

    lotus/
      LotusScene.jsx
      LotusAsset.jsx
      LotusHub.jsx
      LotusInteractionController.js
      lotusRuntime.js

    void/
      ShardSystem.jsx
      ShardSimulation.js
      EventHorizonEffect.js
      VoidInstruction.jsx
      voidRuntime.js
      shaders/

    cosmic/
      BigBangScene.jsx
      WarpScene.jsx
      SolarSystemScene.jsx
      cosmicRuntime.js
      shaders/

  components/
    CinematicRoute.jsx
    CinematicSemanticLayer.jsx
    CinematicUtilityNav.jsx
```

Do not perform a blind rewrite. Extract one proven subsystem at a time with tests and browser verification.

## 4.5 Anti-monolith rule

No new scene file should become a 1,000-line mixed-responsibility component.

A file should normally own one of:

- state;
- rendering;
- simulation;
- interaction;
- timeline;
- data;
- shader source;
- semantic controls.

Large shader strings should move to dedicated modules once stable.

---

# 5. Global performance and usability budgets

These are project targets, not universal laws. Change them only with measured evidence.

## 5.1 Desktop performance targets

Primary target:

- 60 FPS during normal interaction on the selected reference machine.
- No sustained frame time above approximately 22 ms during normal interaction.
- Short transition spikes may occur, but they must not produce repeated visible stalls.
- No continuous rendering while the scene is fully idle unless ambient movement has been explicitly approved.
- No unbounded GPU simulation.
- No per-frame React state updates.
- No per-frame object allocation in hot loops unless profiling proves it harmless.

## 5.2 Renderer targets

- One WebGL canvas.
- DPR capped by performance tier.
- Reuse geometry and materials where possible.
- Use `InstancedMesh`, `Points`, or GPU attributes for repeated objects.
- Avoid thousands of separately raycastable meshes.
- Disable raycasting for decorative geometry.
- Dispose render targets, textures, geometries, materials, audio nodes, and videos when no longer needed.
- Pause or reduce work when the tab is hidden.
- Recover to Evidence when the WebGL context is lost and cannot be restored safely.

## 5.3 Loading targets

Use staged loading.

The initial pond should become interactive before all cosmic content is downloaded.

Required UX:

- A clear loading state.
- A working Evidence link during loading.
- A failure path.
- No false progress percentage unless it reflects actual tracked assets.
- No autoplay audio before user permission.
- No blocking on optional easter eggs.

## 5.4 Accessibility and control targets

Always provide:

- Evidence access.
- Skip experience.
- Keyboard-operable primary choices.
- Visible focus.
- A reduced-motion route or composed fallback.
- A way to escape a long transition.
- Safe handling for pointer leave, pointer cancel, tab blur, and visibility change.

Do not make hover the only source of essential information.

Do not use intense flashing without checking frequency and duration. The big-bang flash must be brief, controlled, and reduced or removed for motion-sensitive users.

---

# 6. Scene 1 — Dark pond

## 6.1 Purpose

The pond establishes:

- mood;
- interaction vocabulary;
- the teal light language;
- stillness versus response;
- the lotus as the narrative anchor.

It should feel alive without looking like a particle demo.

The pond is not an open-world ecosystem. It is a carefully staged theater set.

## 6.2 Preserve the accepted foundation

Keep:

- the current GPU height-field water;
- directional pointer strokes;
- bounded settling;
- demand rendering;
- the cursor pearl;
- the contact shadow;
- the restrained reflection;
- short-range lotus illumination;
- the Evidence fallback.

Do not rebuild accepted water behavior while adding fireflies.

## 6.3 Environment composition

Use layered depth instead of expensive simulation.

Recommended layers:

1. **Foreground silhouettes**
   - partial reeds;
   - a near lily pad;
   - one dark branch or grass cluster;
   - used to frame the scene and hide edges.

2. **Interactive water plane**
   - existing simulation;
   - subtle base normal detail only if it does not fight the simulated normals;
   - restrained Fresnel;
   - no mirror-like full reflection unless approved by browser evidence.

3. **Midground**
   - lotus;
   - a small number of lily pads;
   - one or two frog locations;
   - reflected light hints.

4. **Background**
   - simple bank geometry;
   - fog;
   - low-detail countryside silhouette;
   - restrained sky or moon contribution.

Darkness is part of the performance strategy. Do not light every object equally.

## 6.4 Firefly system

### Correct rendering approach

Use one of:

- `THREE.Points` with a custom shader; or
- instanced camera-facing quads.

Do not create one React component or mesh per firefly.

Start with a tiered count, for example:

- High: 1,500–2,500.
- Medium: 700–1,200.
- Safe: 250–500.

The exact count must be decided by profiling and visual density, not ego.

### Per-firefly data

Recommended attributes:

```text
base position
wander phase
wander frequency
wander amplitude
brightness seed
size seed
attraction sensitivity
depth layer
```

### Motion model

Fireflies should combine:

- low-frequency wandering;
- mild local curl/noise motion;
- attraction toward the pointer or pearl;
- a soft orbit/tangential component near the pointer;
- easing back toward their habitat region;
- individual response delay.

Conceptual force:

```text
velocity =
  wander
  + pointerAttraction
  + nearPointerOrbit
  + habitatReturn
```

Full boids are not required unless direct browser evidence shows obvious clustering artifacts that simpler fields cannot solve.

### Pointer behavior

When the pointer moves:

- estimate pointer velocity;
- increase attraction gradually;
- let nearby fireflies react first;
- keep a scattered population elsewhere;
- reinforce the existing pearl rather than replacing it with a giant cyan blob.

When the pointer becomes static:

- attraction should decay after a short intentional hold;
- fireflies should peel away at different rates;
- the pearl may remain as the precise pointer representation;
- the swarm must not abruptly explode outward.

When the pointer leaves:

- restore the native cursor according to the accepted route behavior;
- stop attraction;
- return fireflies to ambient motion;
- reset stale pointer velocity;
- do not create a final water stroke.

### Idle rendering

If ambient fireflies move continuously, the pond technically cannot fully sleep.

Choose deliberately:

- **Preferred:** very low-rate ambient updates or shader time only while visible, with a low-cost tier.
- **Alternative:** pause most motion after a long idle and preserve a composed still image.
- **Rejected default:** permanent high-density full-speed particle animation merely because particles exist.

Measure the cost.

## 6.5 Lily pads and frogs

Lily pads:

- Use a small set of authored or procedurally varied meshes.
- Share geometry and materials.
- Apply small transforms from water state only if the sampling cost is justified.
- Do not simulate rigid-body buoyancy.

Frogs:

- Use one or two readable cameos, not a colony.
- Loop a very restrained breathing or throat animation.
- Trigger rare blink or hop events through a seeded schedule.
- Do not make random motion frequent enough to distract from the lotus.
- Audio should be spatially subtle and rate-limited.

## 6.6 Scene 1 modules

Recommended extraction:

```text
PondScene.jsx
WaterSystem.jsx
CursorPearl.jsx
FireflySystem.jsx
PondEnvironment.jsx
PondAmbientDirector.js
```

`DarkPoolScene.jsx` may become `PondScene.jsx`, but do not mix future void or cosmic rendering into it.

## 6.7 Scene 1 acceptance criteria

- The accepted water behavior is unchanged unless explicitly approved.
- The fireflies read as a living swarm, not screen-space glitter.
- Fireflies gather progressively around pointer movement.
- The pointer remains locatable.
- Static-pointer dispersal is gradual and varied.
- Pointer leave and tab blur cleanly reset attraction.
- The lotus remains the visual anchor.
- The scene stays within the selected performance tier.
- Decorative objects do not block lotus raycasting.
- Evidence and keyboard behavior remain available.
- No new dependency was added without a demonstrated need.

## 6.8 Scene 1 ideas the AI should reject or modify

Reject by default:

- true fluid splashes;
- real-time ray tracing;
- hundreds of independently animated frogs;
- dynamic weather;
- physically simulated lily-pad buoyancy;
- a second canvas for fireflies;
- bloom strong enough to erase firefly separation;
- replacing the pearl with an imprecise cursor cloud;
- constant high-frequency camera drift.

---

# 7. Scene 2 — Lotus opening and five destinations

## 7.1 Purpose

The lotus converts atmosphere into portfolio navigation.

It must clearly answer:

- What can I select?
- What does each selection represent?
- What has already been visited?
- What is currently focused?
- How do I access the same information without the cinematic?

A beautiful flower that hides its navigation meaning is a failed portfolio interface.

## 7.2 Production asset direction

The current procedural lotus remains useful as a prototype and fallback reference.

The production lotus should be authored in Blender and exported as GLB.

Required asset properties:

- 13 named petals.
- Five primary interactive petals.
- Eight secondary structural petals beneath or around them.
- Stable origins near each petal base.
- Consistent local forward direction.
- UVs suitable for subtle material detail.
- Sufficient thickness to avoid paper-thin silhouettes unless paper-thin is the approved art direction.
- Clean transforms.
- Predictable scale.
- Named center/core object.
- Optional authored bones or shape keys for opening.
- A metadata map connecting the five primary petals to destination IDs.

Suggested names:

```text
lotus_root
lotus_core
petal_primary_00
petal_primary_01
petal_primary_02
petal_primary_03
petal_primary_04
petal_secondary_00
...
```

Do not depend on Blender-generated default names.

## 7.3 Opening choreography

The opening should have:

1. **Recognition**
   - pearl/fireflies acknowledge proximity;
   - lotus lighting responds;
   - water does not produce an unrelated disturbance.

2. **Pressure**
   - center compresses or gathers energy;
   - quiet anticipation;
   - audio tension.

3. **Rise**
   - lotus emerges or straightens;
   - camera moves toward a more legible top-down angle.

4. **Unfurl**
   - secondary petals open first or support the primary reveal;
   - the five primary petals become clearly distinct.

5. **Settle**
   - motion overshoot resolves;
   - labels or semantic controls become available;
   - camera stops fighting the user.

Do not animate every petal with the same delay and easing. Controlled variation is required.

## 7.4 Interaction behavior

The five primary petals should support:

- pointer hover;
- pointer press;
- click;
- keyboard focus;
- Enter/Space activation;
- spatial arrow navigation if the existing Lotus Hub retains it;
- retrieved/visited state;
- selected/busy state.

The visible 3D response and semantic control state must stay synchronized.

Use invisible interaction proxies if the petal silhouettes are hard to target. Proxies must not overlap so much that the wrong petal is selected.

## 7.5 Destination meaning

The AI must not invent the final meaning without user approval.

A recommended conceptual mapping is:

- strongest AI/ML skills;
- major projects;
- professional experience;
- research or technical depth;
- personal/contact/about.

However, the existing Evidence data model and the user's intended narrative must decide the final mapping.

The text labels may be visually delayed for atmosphere, but the meaning cannot remain permanently hidden.

## 7.6 Material direction

The current procedural lotus uses emissive teal, visible edges, and fiber lines.

Do not assume this should survive unchanged in the production asset.

Evaluate whether the final mood needs:

- organic waxy petals;
- translucent edges;
- restrained subsurface-like lighting;
- technical fiber lines;
- a hybrid organic/technical aesthetic.

Do not stack all of these simultaneously.

The flower should not look like a wireframe UI control unless that is an approved intentional direction.

## 7.7 Scene 2 acceptance criteria

- The five primary destinations are immediately distinguishable after settling.
- The eight secondary petals support the flower silhouette without behaving like selectable controls.
- Pointer and keyboard selection map to the same destination.
- Focus is visible.
- Retrieved state remains legible.
- The opening has anticipation, action, and settling.
- The camera ends in a stable usable position.
- The original pond remains visually connected.
- No destination requires hover to understand.
- Asset names and metadata are validated.
- GLB load failure falls back safely.
- The current procedural lotus is not deleted until the authored replacement is verified.

## 7.8 Scene 2 ideas the AI should reject or modify

Reject by default:

- runtime procedural generation as the final fracture-ready asset;
- 13 equally interactive petals;
- labels only visible on hover;
- opening longer than the content value justifies;
- camera movement that prevents selection during the settled state;
- a unique shader and material instance for every petal without need;
- dynamically importing a large animation library only for petal opening.

---

# 8. Scene 3 — Lotus disassembly and helix

## 8.1 Purpose

This is the handoff from portfolio navigation into the deeper cinematic.

It should feel like the lotus is intentionally transformed into information or matter, not like the mesh suddenly explodes.

## 8.2 Do not fracture at runtime

The production direction is offline-prepared fragments.

Use Blender or Houdini to:

1. duplicate the final lotus petals;
2. fracture or manually segment them;
3. preserve fragment origin relationships;
4. export fragment geometry and metadata;
5. validate fragment count and total memory;
6. generate target attributes for the browser simulation.

Do not run computational geometry fracture algorithms in the visitor's browser.

## 8.3 Fragment representation

Preferred options:

### Option A — Instanced fragment archetypes

Use a limited library of small shard geometries and many instances.

Advantages:

- fewer geometry buffers;
- efficient draw calls;
- easier GPU animation.

Disadvantage:

- less exact reconstruction of the original petal.

### Option B — Merged fragment geometry with per-fragment attributes

Merge prepared fragments into one or a few buffer geometries.

Attributes may identify:

- fragment index;
- petal source;
- local centroid;
- original transform;
- helix target;
- random seed.

Advantages:

- more faithful original shape.

Disadvantage:

- more complex data preparation.

The AI must choose based on the actual authored asset and measured memory, not abstract preference.

## 8.4 Required fragment data

Each fragment should have enough data to reproduce:

- its intact-lotus position;
- its intact rotation;
- its source petal;
- its delay;
- its helix radius;
- its helix phase;
- its helix vertical or depth offset;
- one of five later stream assignments;
- its absorption order;
- its random variation;
- optional color/material variation.

Example conceptual record:

```ts
type FragmentRecord = {
  sourcePetal: number;
  intactPosition: [number, number, number];
  intactQuaternion: [number, number, number, number];
  helixPhase: number;
  helixRadius: number;
  helixPitch: number;
  streamId: 0 | 1 | 2 | 3 | 4;
  absorptionRank: number;
  seed: number;
};
```

This data should be binary or compact at production scale. Do not ship huge JSON arrays of thousands of vectors unless measured size remains acceptable.

## 8.5 Handoff from intact lotus to fragments

The transition must avoid a visible pop.

Recommended method:

1. Place fragments exactly over the intact petals.
2. Render both during debug with distinct colors to verify alignment.
3. At the handoff frame:
   - freeze or complete the intact lotus pose;
   - enable fragments in the exact matching pose;
   - disable intact petals;
   - begin fragment movement.
4. Hide the swap with:
   - a small light pulse;
   - motion onset;
   - center occlusion;
   - sound transient.

Do not hide a bad alignment behind an enormous flash during development. Prove alignment first.

## 8.6 Helix motion

The helix should be deterministic and authored through parameters, not a general rigid-body simulation.

Conceptual motion:

```glsl
float angle = aHelixPhase + uProgress * aAngularSpeed;
float radius = mix(aStartRadius, aEndRadius, radialCurve(uProgress));
vec3 orbitOffset = vec3(
  cos(angle) * radius,
  helixPitch(angle, aHelixPitch),
  sin(angle) * radius
);
```

Add controlled noise after the base path works.

Use:

- staggered starts;
- varied radius;
- varied angular speed;
- grouped waves from petal sources;
- a readable global flow direction.

Avoid:

- completely independent random trajectories;
- uniform tornado motion;
- fragments clipping through the camera without intention;
- unlimited motion blur.

## 8.7 Camera and audio

Camera:

- Begin from the settled lotus view.
- Move only enough to make the disassembly legible.
- Avoid spinning the camera while the fragments also spin.
- Use one dominant motion source.

Audio:

- Use an original layered whoosh.
- Build from petal rustle or brittle material into a broader spatial sweep.
- Mark timeline events for:
  - fracture onset;
  - first orbit;
  - full helix;
  - blackout.

## 8.8 Transition to darkness

The blackout is a useful scene boundary.

Use it to:

- stop or park pond systems;
- switch camera rigs;
- prepare the void scene;
- change audio ambience;
- begin loading any remaining singularity assets;
- reset pointer representation.

The blackout must be brief and intentional. It should not conceal a loading stall without a fallback.

## 8.9 Scene 3 acceptance criteria

- Intact petals and fragments align before movement.
- The swap has no visible geometry pop.
- Fragment motion is GPU-driven or otherwise batched.
- Draw calls remain bounded.
- Fragment count changes by performance tier.
- The helix has a clear composition, not random noise.
- The pond systems stop unnecessary work after the transition.
- The scene can skip safely.
- Resize, blur, tab hiding, and route failure do not leave stale fragments or audio.
- Original source assets and export scripts are documented.

## 8.10 Scene 3 ideas the AI should reject or modify

Reject by default:

- browser runtime mesh fracture;
- one mesh and React component per fragment;
- a general rigid-body physics engine for authored helix motion;
- thousands of unique materials;
- uncontrolled camera roll;
- increasing fragment count as the primary method of improving quality;
- adding volumetric fog before the fragment silhouette and timing work.

---

# 9. Scene 4 — Void instruction and singularity hold

## 9.1 Purpose

This is the strongest interactive scene.

The user changes from observer to active force. Holding should feel like accumulating power. Releasing should have a deliberate consequence. Completion should feel earned.

Build and perfect this scene before expanding the cosmic destination.

## 9.2 State sequence

Required states:

1. `VOID_INSTRUCTION`
2. `SINGULARITY_HOLDING`
3. `SINGULARITY_RELEASED`
4. `SINGULARITY_COMPLETE`

The user can move between them only through valid transitions.

### `VOID_INSTRUCTION`

- Mostly dark scene.
- Minimal ambient fragment visibility.
- Instruction appears.
- Pointer representation is clear.
- User may press and hold.
- Keyboard equivalent is provided.

Do not write vague pseudo-divine text so long that the user does not know what to do.

The instruction can be atmospheric, but it must contain a direct action such as “Hold to draw the fragments inward.”

### `SINGULARITY_HOLDING`

- Hold progress rises.
- Five fragment streams become active.
- Singularity size grows.
- Orbit tightens near the center.
- Audio tension rises.
- Distortion grows within a capped radius.
- Progress cannot depend solely on frame count.

### `SINGULARITY_RELEASED`

- Triggered when the user releases before completion.
- Absorption stops.
- Remaining fragments transition into a stylized fall.
- Absorbed fragments may remain in the core or partially release based on approved design.
- User is allowed to restart after the release resolves.

### `SINGULARITY_COMPLETE`

- All required fragment streams are exhausted.
- Input is temporarily locked.
- Core reaches a final unstable state.
- Big-bang transition begins.

## 9.3 Input model

Use one normalized hold source:

```ts
type HoldInput = {
  active: boolean;
  source: "pointer" | "keyboard";
  startedAt: number | null;
  durationMs: number;
};
```

Pointer:

- primary button only;
- cancel on pointer cancel;
- define behavior on pointer leave;
- preserve hold if pointer capture is intentionally used;
- release reliably on blur.

Keyboard:

- Space or Enter on the semantic control;
- prevent accidental page scroll while active;
- match pointer timing.

Do not have separate progress implementations for mouse and keyboard.

## 9.4 Five-direction emission layout

The five streams are arranged around a pentagon centered on the pointer/singularity.

The pentagon should exist in view or simulation space, not be recomputed as unrelated world positions by five components.

Each stream owns a subset of fragments through `streamId`.

The stream origin may move with the pointer, but use smoothing and bounds so that:

- the composition remains readable;
- fragments do not jerk on every tiny pointer movement;
- the user cannot move the singularity outside the usable frame;
- the camera does not chase the cursor.

## 9.5 GPU force model

Use a particle/fragment simulation where each fragment receives:

- radial attraction;
- tangential orbit force;
- optional event-horizon tightening;
- low-amplitude noise;
- speed cap;
- absorption threshold.

Conceptual shader logic:

```glsl
vec3 toCore = uCorePosition - position;
float distanceToCore = max(length(toCore), 0.0001);
vec3 radialDirection = toCore / distanceToCore;

vec3 tangent = normalize(cross(radialDirection, uViewForward));
float attraction = attractionCurve(distanceToCore, uHoldProgress);
float orbit = orbitCurve(distanceToCore, uHoldProgress);

velocity += radialDirection * attraction * uDelta;
velocity += tangent * orbit * aOrbitSign * uDelta;
velocity += noiseForce(position, aSeed, uTime) * uNoiseStrength * uDelta;
velocity *= damping;
```

Do not use the exact formula blindly. Tune with browser evidence.

## 9.6 Absorption

When a fragment crosses the absorption threshold:

- mark it absorbed;
- stop rendering it as a normal fragment;
- add its contribution to progress;
- optionally feed a compact core-particle or energy effect;
- do not delete React objects during the frame loop.

Use GPU flags, compacted buffers, or an instance visibility strategy.

Progress should be based on absorbed required fragments, not only elapsed time.

A minimum hold duration may shape pacing, but the visible fragment state must remain consistent with completion.

## 9.7 Event-horizon effect

The event horizon should be a custom screen-space distortion or controlled local material effect.

Recommended components:

- black radial core;
- thin brighter rim;
- local UV distortion;
- restrained chromatic separation;
- sparse accretion particles;
- subtle lensing of background fragments;
- controlled scale linked to absorbed mass.

Do not begin with full-screen heavy post-processing.

Start with:

1. core mask;
2. distortion radius;
3. edge light;
4. fragment orbit;
5. only then add secondary polish.

The effect must not make the pointer location ambiguous.

## 9.8 Release behavior

The user's “no air” idea is stylistic, not physically self-justifying.

A vacuum removes drag. It does not create downward motion. The implementation may still use stylized downward acceleration if the scene defines an artificial gravity or directed collapse.

Recommended release model:

- cancel attraction;
- preserve current velocity briefly;
- blend into downward acceleration;
- reduce tangential energy;
- use mild damping only as an artistic tool;
- stagger fragment fade or landing into darkness;
- settle quickly enough to allow retry.

Do not claim it is physically accurate vacuum behavior.

Conceptual release:

```js
velocity.y -= releaseGravity * delta;
velocity.x *= horizontalDamping;
velocity.z *= horizontalDamping;
```

## 9.9 Progress and communication

The user should feel progress without a generic progress bar.

Possible signals:

- singularity radius;
- rim intensity;
- audio pitch/tension;
- stream depletion;
- fragment speed;
- subtle five-part completion marks.

However, the semantic layer should expose a clear status for assistive technology.

## 9.10 Scene 4 acceptance criteria

- Hold starts reliably with pointer and keyboard.
- Release is detected under pointer up, pointer cancel, blur, and visibility change.
- The five streams remain compositionally distinct.
- Fragments orbit before absorption rather than traveling only in straight lines.
- Progress matches actual fragment absorption.
- Early release produces a calm controlled fall.
- Retry is possible without stale state.
- Completion cannot trigger twice.
- Distortion is local and does not destroy readability.
- Performance tiers change density but preserve behavior.
- The scene can be skipped.
- Reduced-motion users do not receive intense orbiting or distortion.

## 9.11 Scene 4 ideas the AI should reject or modify

Reject by default:

- CPU-updating thousands of fragment transforms;
- React state for every absorbed fragment;
- pointer-following camera;
- unbounded distortion radius;
- progress based only on a timer while visible fragments disagree;
- removing the retry path;
- full-screen flashing throughout the hold;
- claiming stylized gravity is scientifically required.

---

# 10. Scene 5 — Big bang and warp

## 10.1 Purpose

This scene converts the completed singularity into forward momentum and changes the scale from fragments to cosmos.

The viewer has little or no meaningful control during the burst. Therefore this scene should prioritize directed art and reliable performance over simulation purity.

## 10.2 Default hybrid recommendation

Use a hybrid sequence:

1. Real-time singularity reaches completion.
2. Real-time core flash and first radial particles.
3. Optional pre-rendered dense burst or warp section.
4. Real-time camera and solar-system scene take over at a matched frame.

This is the preferred course unless a real-time prototype proves both visually strong and performant.

## 10.3 Real-time components

Keep these real-time:

- final singularity scale;
- rim instability;
- initial flash;
- first star streaks;
- camera FOV impulse;
- a small number of near particles;
- transition cover into the next segment.

## 10.4 Pre-rendered components

Consider pre-rendering:

- dense planet and star burst;
- extreme warp tunnel;
- complex volumetric light;
- highly detailed debris;
- expensive cinematic motion blur.

The video must be:

- encoded in browser-compatible formats;
- tested for autoplay restrictions;
- preloaded before transition;
- supplied with fallback;
- visually matched to the renderer;
- cancellable or skippable;
- free of copyrighted visual or audio material.

Do not make the experience freeze while waiting for the video.

## 10.5 Real-time alternative

If the scene remains fully real-time:

- use instanced low-poly planet silhouettes;
- use star streak billboards;
- animate depth and scale in the vertex shader;
- use a short radial blur approximation only if measured;
- keep textures simple;
- prioritize silhouette, lighting, and speed;
- hide low detail through composition, not wishful thinking.

Fast motion can conceal some detail. It does not conceal bad silhouettes, broken lighting, visible popping, or inconsistent scale.

## 10.6 Camera motion

Use a camera envelope:

1. compression before burst;
2. rapid backward impulse;
3. brief shake;
4. warp acceleration;
5. controlled deceleration;
6. stable solar arrival.

Do not combine:

- continuous random shake;
- camera roll;
- independent planet spin;
- full-screen particle rotation;
- changing FOV;

all at maximum intensity.

One dominant motion must lead.

## 10.7 Sound

Use original or properly licensed sound.

Suggested layers:

- sub-bass pressure;
- transient crack;
- broadband expansion;
- high-frequency star streaks;
- warp body;
- arrival decay.

Avoid copying the identifiable Star Wars hyperspace sound.

## 10.8 Flash safety

- Keep the strongest flash brief.
- Avoid repeated high-contrast strobing.
- Reduce or replace flash under reduced-motion/safety settings.
- Do not use flashing as a permanent mask for broken transitions.
- Test on actual display brightness.

## 10.9 Scene 5 acceptance criteria

- The singularity handoff is seamless.
- No loading stall occurs after completion.
- The user can skip the sequence.
- Audio remains synchronized after tab visibility changes.
- Video fallback or real-time fallback is defined.
- The camera settles cleanly into the solar scene.
- The scene does not rely on copyrighted sound.
- Low-resolution assets are not visibly exposed during arrival.
- Reduced-motion behavior is intentionally composed.
- Performance remains stable enough that speed feels deliberate rather than dropped-frame chaos.

## 10.10 Scene 5 ideas the AI should reject or modify

Reject by default:

- Unreal Pixel Streaming;
- forcing full real-time volumetric simulation;
- dozens of full-resolution planet textures in the initial bundle;
- heavy motion blur before basic timing works;
- prolonged strobing;
- no skip control;
- copyrighted warp audio;
- using a generative-video clip that cannot match start and end camera poses.

---

# 11. Scene 6 — Stylized solar system

## 11.1 Purpose

The solar system is the portfolio's high-level content map.

It is symbolic, not scientifically scaled.

Sol, Terra, and Luna should communicate hierarchy:

- Sol: strongest capabilities or central identity.
- Terra: projects, experience, or broader professional body.
- Luna: supporting details, smaller work, personal context, or secondary evidence.

The final mapping requires user approval.

## 11.2 Do not use real scale

A physically scaled solar system would make navigation unusable.

Use artistic scale and distance while preserving recognizable relationships.

Do not claim the resulting distances are realistic.

## 11.3 Solar scene structure

Recommended structure:

```text
SolarSystemScene
  CameraDirector
  SolNode
  TerraNode
  LunaNode
  Starfield
  OrbitGuides
  SelectionFeedback
  SemanticNavigation
  ContentHandoffLayer
```

Use a small number of meaningful celestial bodies.

Do not fill the scene with every planet unless each planet has a real portfolio purpose.

## 11.4 Arrival

The viewer should first understand:

- where Sol is;
- that Sol is selectable;
- where Terra and Luna are;
- how navigation works;
- how to skip directly to evidence.

Recommended arrival:

1. Warp decelerates.
2. Sol resolves from glare into a readable object.
3. Camera stabilizes.
4. Interaction affordance appears.
5. Secondary bodies become visible.
6. Semantic controls become active.

Do not permit selection while camera and objects are still moving too quickly to target.

## 11.5 Sol interaction

Sol is the primary node.

Clicking or activating Sol may:

- reveal strongest skill evidence;
- open a concise content layer;
- move the camera toward Terra after acknowledgment;
- unlock the next navigation step.

Do not force a long second cinematic merely to display text.

Content should be HTML when possible, not baked into textures inside the 3D scene.

## 11.6 Terra interaction

Terra can represent broader work.

Possible content:

- major projects;
- professional experience;
- AI engineering capabilities;
- deployed systems;
- measurable results.

Use a stable reading state.

The camera may orbit or approach Terra, but must stop for content interaction.

## 11.7 Luna interaction

Luna is the final symbolic node and return trigger.

Before activation, the user should know that it will return or conclude the experience.

The Luna sequence can:

1. move the viewpoint near Luna;
2. rotate toward Terra;
3. begin the return-to-Earth transition;
4. cross through atmosphere/cloud imagery;
5. match-cut into pond mist, moon reflection, or darkness;
6. restore the pond state.

## 11.8 Return transition

The return does not need to be physically continuous.

Preferred method:

- camera rotates toward an artistically positioned night-side Earth;
- acceleration begins;
- satellite silhouettes and clouds streak;
- the frame fills with cloud or atmosphere;
- textures become abstract;
- the abstract motion becomes pond fog or water reflection;
- the pond scene reappears in a known reset state.

Use darkness, cloud cover, or reflection to hide the scene swap.

Looking from the Moon toward Earth does not automatically imply that the visible destination is night. Compose the Sun-Earth-Moon relationship intentionally or openly treat it as stylized.

## 11.9 Content usability

At every solar node:

- provide semantic controls;
- make content readable;
- allow direct Evidence access;
- allow skipping the rest of the experience;
- keep focus management correct;
- return focus after content closes;
- avoid forcing precise 3D clicking only.

## 11.10 Scene 6 acceptance criteria

- Sol, Terra, and Luna have distinct hierarchy.
- Their content mapping is approved.
- Scale is stylized but visually coherent.
- Arrival ends in a stable selectable state.
- Each node works with pointer and keyboard.
- HTML content remains readable.
- Camera transitions have defined end poses.
- The return transition ends at the pond without a visible broken reset.
- The pond is not running expensive hidden simulations during the solar scene.
- Re-entering or replaying does not duplicate canvases, listeners, audio, or assets.
- Evidence remains directly accessible.

## 11.11 Scene 6 ideas the AI should reject or modify

Reject by default:

- physically accurate scale;
- all eight planets without content purpose;
- text rendered only onto 3D surfaces;
- constant orbiting camera during reading;
- requiring precise raycast clicks with no semantic alternative;
- an unskippable return sequence;
- loading every cosmic asset at initial page startup;
- claiming the return geometry is astronomically accurate.

---

# 12. Required production order

Do not implement scenes in narrative order without architecture preparation.

## Milestone 0 — Stabilize and extract

Before new major visuals:

- preserve current tests;
- split water, pearl, lotus, and route responsibilities;
- introduce `ExperienceDirector`;
- introduce transition validation;
- introduce a shared input controller;
- define performance tiers;
- add debug state display in development;
- preserve the current visual output.

Exit condition:

- current Dark Pool and Lotus Hub behavior remains accepted;
- build and tests pass;
- browser evidence shows no regression;
- no additional cinematic scene has been added yet.

## Milestone 1 — Pond completion

Add:

- firefly GPU system;
- restrained environment assets;
- lily pads;
- limited frog cameos;
- performance measurement;
- idle strategy.

Exit condition:

- pond is accepted as the opening scene;
- fireflies and pearl coexist clearly;
- performance tier behavior is proven.

## Milestone 2 — Authored lotus

Add:

- Blender GLB;
- asset validation;
- primary/secondary petal metadata;
- opening animation;
- interaction proxies;
- semantic synchronization.

Exit condition:

- authored lotus replaces prototype without losing navigation or accessibility;
- fragment-ready source asset is approved.

## Milestone 3 — Vertical slice: shatter plus singularity

Build only:

- intact-to-fragment handoff;
- helix;
- blackout;
- instruction;
- hold;
- early release;
- completion flash.

Do not build the full solar system yet.

This is the most important milestone.

Exit condition:

- the 20–30 second vertical slice looks intentional;
- fragment simulation performs;
- release and retry work;
- completion is reliable;
- user approves the interaction.

## Milestone 4 — Big bang and warp

Choose hybrid or real-time after a focused prototype comparison.

Exit condition:

- seamless handoff into a temporary solar arrival scene;
- no stall;
- safe flash;
- original audio.

## Milestone 5 — Solar system

Build Sol, Terra, Luna and HTML content handoffs.

Exit condition:

- portfolio evidence remains easy to reach;
- navigation hierarchy is clear;
- camera settles;
- node interactions work.

## Milestone 6 — Return and production admission

Add the return transition, final loading strategy, completed capability preflight, production routing, failure recovery, and final performance validation.

Exit condition:

- the cinematic can be admitted to production without blocking users who should receive Evidence;
- direct Evidence access always works;
- replay and return do not leak resources.

---

# 13. AI work protocol for every implementation task

Before coding, the AI must write a bounded task specification.

Required format:

```md
## Purpose
What feeling or usability problem this pass solves.

## Current evidence
What was observed in the running browser and current code.

## Scope
Exactly what files, systems, and behavior may change.

## Non-goals
What will not be added.

## Technical approach
Rendering, state, asset, and cleanup strategy.

## Performance budget
Expected counts, passes, allocations, and frame behavior.

## Interaction behavior
Pointer, keyboard, blur, cancel, resize, and skip behavior.

## Fallback
Reduced motion, unsupported runtime, and failure handling.

## Acceptance criteria
Observable pass/fail statements.

## Removal plan
What experiment or old behavior is deleted if this direction is accepted.
```

## 13.1 One signature problem at a time

A coding session should not simultaneously:

- add fireflies;
- replace the lotus asset;
- implement shards;
- add audio;
- redesign navigation;
- introduce post-processing.

Choose one bounded system.

## 13.2 AI prompt template

Use this template when assigning work to an AI:

```md
You are working in `nakien0205/Portfolio` on branch `prototype`.

Read `AGENTS.md` and `AI_CINEMATIC_IMPLEMENTATION_DIRECTIVE.md` first.

Task:
[one bounded task]

Current accepted behavior that must remain:
[list]

Acceptance criteria:
[list measurable outcomes]

Performance budget:
[counts, frame behavior, renderer constraints]

Files allowed to change:
[list]

Explicit non-goals:
[list]

Verification:
- run tests;
- run build;
- inspect in a real desktop browser;
- report console output;
- capture evidence;
- report unverified visual claims honestly.

Do not commit.
Do not add dependencies without proving the current stack cannot solve the task.
Challenge this task before implementation if it conflicts with either instruction file.
```

## 13.3 Required AI output after implementation

The AI must report:

- what changed;
- what did not change;
- files modified;
- tests run;
- build result;
- browser sizes inspected;
- measured performance where relevant;
- accessibility/fallback behavior;
- remaining limitations;
- any claim that was not visually verified.

Do not say “done” when only the code compiles.

---

# 14. Examples of required rebellion

## Example 1 — “Add UE5 to the website”

**Decision:** Reject as the normal runtime.

**Reason:** It would require streaming infrastructure or an unsupported browser-runtime path and would add latency, cost, operational failure modes, and poor semantic integration.

**Better direction:** Keep interaction in Three.js. Use UE5 only for offline reference or a short pre-rendered transition if it passes a stitching test.

## Example 2 — “Use 100,000 individual petal meshes”

**Decision:** Reject.

**Reason:** Object, draw-call, update, and memory overhead are not justified.

**Better direction:** Use GPU-driven fragments, instancing, points, merged geometry, and performance tiers.

## Example 3 — “Add more bloom because it still does not look premium”

**Decision:** Reject or postpone.

**Reason:** Bloom cannot repair weak composition, material response, silhouette, timing, or hierarchy.

**Better direction:** Compare the current browser output against a specific reference and identify whether the actual problem is lighting, contrast, timing, asset quality, or framing.

## Example 4 — “Remove the Evidence button because it ruins immersion”

**Decision:** Reject.

**Reason:** The portfolio's primary purpose is to expose professional evidence. The cinematic is an enhancement, not a gate.

**Better direction:** Style the Evidence control to fit the scene while keeping it clearly accessible.

## Example 5 — “Make every planet clickable”

**Decision:** Modify or reject.

**Reason:** Additional nodes create content and navigation obligations. Decorative planets do not become useful because they are interactive.

**Better direction:** Keep Sol, Terra, and Luna as the meaningful hierarchy. Add a planet only when it represents approved content unavailable elsewhere.

## Example 6 — “Use a physics engine for the helix”

**Decision:** Reject by default.

**Reason:** The desired motion is authored and deterministic. General rigid-body physics adds cost and reduces directability.

**Better direction:** Use parameterized GPU trajectories and controlled noise.

## Example 7 — “The petals fall because there is no air”

**Decision:** Correct the claim.

**Reason:** No air means no drag. It does not create downward acceleration.

**Better direction:** Describe the release as stylized artificial gravity or directed collapse and implement the visually desired acceleration honestly.

## Example 8 — “Implement all remaining scenes in one prompt”

**Decision:** Reject.

**Reason:** The task cannot be verified coherently, and the AI will create tightly coupled placeholder quality.

**Better direction:** Complete the shatter-plus-singularity vertical slice before beginning the big bang or solar system.

---

# 15. Definition of done for the full cinematic

The full cinematic is complete only when all of these are true:

## Product

- The portfolio's strongest evidence is reachable quickly.
- The cinematic supports rather than hides the user's AI-engineering identity.
- Sol, Terra, Luna, and the five petals have approved meaning.
- The narrative loop is understandable.
- Skip and Evidence controls remain available.
- No scene exists only because it is technically possible.

## Visual

- Each scene has one clear visual hierarchy.
- The pond, lotus, void, and cosmic scenes share a coherent color and motion vocabulary.
- Transitions have verified start and end poses.
- Effects support motion rather than covering weak assets.
- Stillness is used intentionally.
- The experience has been reviewed as motion, not only screenshots.

## Engineering

- One real-time canvas.
- Explicit experience state machine.
- Validated transitions.
- Staged asset loading.
- Central input, audio, camera, and performance ownership.
- GPU-driven repeated objects.
- No scene monolith absorbing all behavior.
- Clean disposal.
- No duplicate listeners, canvases, audio, or animation loops.
- Context loss and load failure route safely.
- Production capability preflight is complete.

## Performance

- Reference desktop meets the selected target.
- Medium and safe tiers preserve narrative and navigation.
- Idle scenes do not waste unreasonable resources.
- No uncontrolled simulation.
- No repeated long-frame stalls.
- Initial pond interaction is not blocked by all later assets.

## Accessibility and fallback

- Evidence Index remains complete.
- Keyboard controls work.
- Focus is visible.
- Reduced-motion behavior is deliberately composed.
- Pointer cancel, leave, blur, and tab hiding are handled.
- Flashing is controlled.
- Semantic status updates are present where needed.

## Verification

- Tests pass.
- Production build passes.
- Relevant desktop browser sizes are inspected.
- Fallback route is inspected.
- Console is clean.
- Performance is measured.
- Remaining limitations are reported honestly.
- The user has approved the actual browser experience.

---

# 16. Immediate next action

Do not begin Scene 3 yet.

The correct next action is:

1. Run and visually inspect the current `prototype` Dark Pool at a representative desktop resolution.
2. Record the current component responsibilities.
3. Extract the existing accepted systems without visual changes:
   - water;
   - pearl;
   - lotus;
   - route/state direction.
4. Introduce an `ExperienceDirector` that can represent the current four states without changing behavior.
5. Add transition tests.
6. Only then implement the firefly system as the first new bounded visual subsystem.

The current water and pearl are valuable accepted work. Preserve them.

The current procedural lotus is valuable prototype work. Do not mistake it for the final fracture-ready asset.

The current stack is sufficient. The project now needs disciplined production, authored assets, GPU systems, and controlled sequencing—not a search for a magical animation library.

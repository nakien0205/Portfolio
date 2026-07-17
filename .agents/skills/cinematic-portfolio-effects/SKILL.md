---
name: cinematic-portfolio-effects
description: Direct and implement a distinctive interactive portfolio experience in this React, GSAP, and React Three Fiber codebase. Use when a request involves reference-site-inspired hover behavior, pointer-reactive heroes, choreographed entrance or scroll animation, real-time 3D, layered background imagery, cinematic portfolio polish, or deciding which visual effect belongs on this site.
---

# Cinematic Portfolio Effects

Create one coherent experience around the portfolio's subject: machine-learning systems that resolve signal from noise. Translate references into original interaction principles; never copy their assets, copy, composition, or branded visual identity.

## Start with evidence

1. Inspect the current page, stack, assets, and existing animation before proposing changes.
2. If reference URLs are supplied, inspect the live desktop interaction and at least one narrow viewport. Record what actually moves, what triggers it, and what remains usable without motion.
3. Read [references/reference-sites.md](references/reference-sites.md) when the request mentions the four seeded references. Treat the observations as a dated snapshot and refresh them when exact current behavior matters.
4. State the page's job and choose one signature effect. Do not add every available effect.

## Route to companion skills

Read only the companion skills needed for the selected direction:

- Use `frontend-design` for art direction, typography, layout, and avoiding generic portfolio patterns.
- Use `interaction-design` for motion purpose, timing, feedback, focus, and accessibility.
- Use `gsap-react` plus `gsap-core` for React lifecycle and DOM/SVG motion.
- Add `gsap-timeline` for a multi-beat entrance; add `gsap-scrolltrigger` for scroll-linked or pinned sequences.
- Use `gsap-performance` for pointer followers, heavy timelines, or jank investigation.
- Use `react-three-fiber` for interactive WebGL scenes. Add `threejs-animation` only for clips, morphs, skeletal animation, or procedural 3D motion.

Prefer the libraries already in `package.json`. Do not add Motion/Framer Motion merely because an example in another skill uses it.

## Choose the effect

### Pointer-reactive hero

Use for a hero whose meaning changes as the pointer explores it. Prefer layered DOM or SVG when the effect is graphic and two-dimensional. Use `gsap.quickTo()` for frequently updated x/y/rotation values. Normalize pointer coordinates to `[-1, 1]`, clamp movement, and keep the response subtle enough that text remains readable.

Provide a touch fallback based on scroll progress or a short ambient loop. Preserve keyboard navigation and never require hovering to reveal essential content.

### Real-time 3D

Use only when depth communicates something real: detection space, feature layers, model topology, or uncertainty. Extend the existing R3F scene before adding another canvas. Keep React state out of `useFrame`, reuse geometry/materials, cap DPR, lazy-load heavy assets, and provide a static fallback for reduced motion or weak devices.

Do not embed Spline by default. This repo already owns a React Three Fiber implementation; use an external embed only when the user explicitly chooses an external authoring workflow.

### Entrance choreography

Use one GSAP timeline with named beats and a total non-blocking duration. Reveal the page's thesis first, supporting interface second, and optional atmosphere last. Keep navigation available and do not delay access behind a decorative loader.

Initialize hidden states in the same `useGSAP()` scope to prevent flashes, clean up automatically, and show the final state immediately under `prefers-reduced-motion`.

### Layered background imagery

Build a scene from separate foreground, midground, and background assets rather than one flattened wallpaper. Use `<picture>` for responsive art direction, meaningful `alt` text only for content images, empty `alt` for decorative layers, and gradients or overlays to protect text contrast.

Animate layers with transforms and modest parallax. Keep critical content in normal document flow. Use optimized AVIF/WebP sources where available, explicit dimensions, lazy loading below the fold, and a low-cost mobile composition.

## Integrate with this portfolio

The current hero already combines a long pinned GSAP sequence and one R3F canvas. Before adding an effect, decide whether to extend, replace, or remove part of that system. Do not stack a second scroll story, canvas, loader, or pointer follower on top of it without a clear reason.

The checked-out React application is the active portfolio and the implementation source of truth. Do not route work into an external replacement project unless the user explicitly starts a separate direction.

Use a two-person direction loop. The user owns taste, feeling, references, and final preference. Codex owns feasibility, coherence, accessibility, performance, and implementation truth. When a choice materially changes the experience, present two or three distinct directions with their costs and tradeoffs, then wait for the user's preference before implementation.

Interpret "human-made" or "months-crafted" motion as a request for choreography, responsive cause and effect, continuity, secondary motion, and repeated visual review. Do not translate it into a larger number of effects.

Keep the visual language tied to the portfolio's evidence-first ML story. Favor effects that explain perception, feature extraction, ranking, uncertainty, or decision-making. Avoid decorative particles, floating cards, generic glowing orbs, and unrelated sci-fi chrome.

## Implementation gate

Before editing, write a compact internal specification:

- narrative purpose;
- trigger: load, pointer, scroll, or state change;
- affected elements;
- final readable/static state;
- desktop and touch behavior;
- reduced-motion behavior;
- performance budget and fallback;
- exact existing effect being extended or replaced.

If the purpose cannot be stated in one sentence, simplify the effect.

## Verification

After implementation:

1. Run the existing build.
2. Inspect the experience in a real browser at desktop and mobile widths.
3. Check pointer, touch fallback, keyboard focus, and `prefers-reduced-motion`.
4. Confirm the final content is readable with JavaScript animation disabled or skipped.
5. Check console errors, duplicate canvases/listeners, layout shift, clipped content, and stale ScrollTriggers.
6. Test a low-cost rendering path: reduced DPR, static fallback, or disabled atmosphere.
7. Remove an effect if it competes with the signature moment or weakens the portfolio's message.

Report what was verified. Do not claim smoothness, accessibility, or parity with a reference without direct evidence.

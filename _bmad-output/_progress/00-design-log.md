# Design Log

**Project:** Portfolio  
**Started:** 2026-07-16  
**Method:** Whiteport Design Studio (WDS v6)

---

## Backlog

- [x] Audit the active Vite application and rendered browser experience
- [x] Create the simplified project brief from the canonical SPEC and audit
- [ ] Create a focused trigger map from existing documentation
- [ ] Define UX scenarios for the complete Lotus Evidence Experience
- [ ] Design and specify the Must vertical slice
- [ ] Implement and validate the Must vertical slice

---

## Current

| Task | Started | Agent |
| --- | --- | --- |
| — | — | — |

---

## Design Loop Status

| Scenario | Step | Page | Status | Updated |
| --- | --- | --- | --- | --- |

**Status values:** `discussed` → `wireframed` → `specified` → `explored` → `building` → `built` → `approved` | `removed`

---

## Key Decisions

| Date | Decision | Source | Participants |
| --- | --- | --- | --- |
| 2026-07-16 | Treat the repository as a brownfield implementation with a Kaikaku-scale Lotus transformation; reserve Phase 8 for later focused improvements | Canonical SPEC and WDS compatibility audit | User, Codex |
| 2026-07-16 | Preserve evidence-first content and the demand-driven single-canvas pattern; replace the current linear hero and fallback routing | Browser and architecture audit | User, Codex |
| 2026-07-16 | Position primarily for Machine Learning or AI Engineer hiring decisions, with recruiters as a secondary audience | User confirmation and simplified brief | User, Codex |
| 2026-07-16 | Optimize for earning interviews through credible technical assessment | User confirmation and simplified brief | User, Codex |
| 2026-07-16 | Use behavioral acceptance criteria for the first slice and defer numeric targets until a browser-tested baseline exists | User confirmation and simplified brief | User, Codex |

---

## Progress

### 2026-07-16 — Simplified Project Brief approved

- Confirmed primary audience: technical hiring managers for Machine Learning or AI Engineer roles.
- Confirmed secondary audience: recruiters and other professional evaluators.
- Confirmed professional outcome: earn interviews through credible technical assessment.
- Confirmed behavioral acceptance criteria for the first slice; numeric baselines are deferred.
- Confirmed no fixed deadline or budget, current static Vite deployment, and deferred first-slice analytics.
- Saved identical WDS compatibility outputs:
  - `A-Product-Brief/project-brief.md`
  - `A-Product-Brief/product-brief.md`

### 2026-07-16 — Codebase scan completed

- Confirmed a small single-page React/Vite application with one GSAP orchestration block and one lazy-loaded R3F canvas.
- Confirmed no router, test framework, state layer, audio system, or formal capability gate.
- Confirmed the current mobile route still runs cinematic scroll behavior and therefore conflicts with the Lotus bypass contract.
- Detailed findings are being recorded in `analysis/lotus-transformation-audit.md`.

### 2026-07-16 — Architecture and browser audit completed

- Production build passed with Vite's runner config loader.
- Desktop opening, scan, decision, pointer, and keyboard behavior were inspected in a real browser.
- Mobile still loads the cinematic canvas and long hero, violating the new bypass contract.
- Reduced motion avoids WebGL but still shows the old hero instead of the evidence index.
- WebGL failure produces a blank canvas and renderer errors instead of a safe route.
- Preservation, replacement, retirement, risks, target architecture, and prioritized recommendations are documented in `analysis/lotus-transformation-audit.md`.

### 2026-07-16 — WDS routing corrected

- The repository is an existing Vite/React product.
- The Lotus Evidence Experience is a full information-architecture and navigation transformation, not a Phase 8 Kaizen-sized update.
- The canonical contract is `specs/spec-hero-signal-system/SPEC.md` with `experience-rules.md`.
- Phase 8 is reserved for focused post-launch improvements.

---

## Log

### 2026-07-16 — Phase 1 simplified brief completed

- Canonical output: `A-Product-Brief/project-brief.md`
- Compatibility copy: `A-Product-Brief/product-brief.md`
- Next: Phase 2 Trigger Mapping from existing documentation

### 2026-07-16 — Analysis completed

- Output: `analysis/lotus-transformation-audit.md`
- Next: Simplified project brief using the SPEC and audit as existing documentation

### 2026-07-16 — Project initialized

- Type: Brownfield implementation with Kaikaku transformation scope
- Complexity: Complex web experience
- Tech stack: Vite, React, GSAP, React Three Fiber
- Brief level: Simplified
- Alignment: Ready to start

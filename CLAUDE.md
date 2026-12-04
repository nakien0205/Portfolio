# CLAUDE.md

@AGENTS.md

The rules in `AGENTS.md` apply to Claude. Wherever it says "Codex", read it as "Claude": Claude is the realism and implementation director, and the user is the taste director. Do not commit. The user owns commits.

## Commands

Run these from the repository root:

| Task | Command |
| --- | --- |
| Dev server (http://127.0.0.1:5173/) | `npm run dev -- --configLoader runner` |
| Production build | `npm run build -- --configLoader runner` |
| Preview the build | `npm run preview` |
| All tests | `npm test` (Node's built-in `node --test`, no framework) |
| One test file | `node --test tests/<name>.test.mjs` |
| Evidence content tests | `npm run test:evidence` |

Use `--configLoader runner` so Vite doesn't run into the generated-cache permission problem. Vite's cache lives in `.cache/vite`.

## Architecture

- `src/main.jsx` → `src/App.jsx`: decides the route once and lazy-loads only that route.
- `src/route.js` and `src/capabilityPreflight.js`: choose between two routes.
  - **Evidence Index** (`src/components/EvidenceIndex.jsx`, `src/evidence-index.css`): the complete, plain fallback. Touch, narrow, reduced-motion, no-WebGL and uncertain devices get this route, and so does any URL with an evidence hash (`#evidence`, `#evidence-ledger`, `#evidence-professional-links`, or a record anchor).
  - **Cinematic route** (`src/components/CinematicRoute.jsx`, `src/cinematic.css`): the desktop night pond and rocket journey.
- Cinematic pieces:
  - `DarkPoolScene.jsx`: the single R3F canvas and the journey camera. It still holds the unused old dark-pool water and cursor-pearl code.
  - `NightPond.jsx`, `NightPondCreatures.jsx`, `nightPondFireflies.js`, `nightPondCreatures.js`: the pond, frog, fish and firefly hive.
  - `rocketJourney.js`: journey phases (pond → to-rocket → rocket-ready → launching → cruise), broadcast shots (approach, pad, tracking, alongside, orbit, sideways), letterbox lens, altitude, booster, stage-separation and space-set maths.
  - `RocketReflection.jsx` (the clickable reflection decal), `RocketLaunchSite.jsx` (pad, Falcon Heavy, towers, trees, flames, smoke), `JourneySky.jsx` (stars, moon, night-to-space colour, speed streaks; the radial `RadialSpeedLines` is parked, unmounted), `SpaceScene.jsx` (Earth, sun and upper stage for the two space shots), `RocketUpperStage.jsx` (the second stage + Dragon model, engine, vacuum plume and paint shared by the pad rocket and the space set).
- Content:
  - `src/data/evidence.js`: all project records and professional links, deep-frozen.
  - `src/data/evidenceSchema.js`: validation and release blockers.
- Preview entry: `/?preview=dark-pool`.
- Heavy runtime state (phases, timelines, particles) lives in the plain `.js` runtime modules. The `.jsx` components wire those modules into React. Keep per-frame work out of React state.

## Tests encode design contracts

The tests in `tests/` mostly check boundaries, not just behaviour: one canvas, lazy loading, no retired code, phase order, the link-gating rules, and no CSS `@keyframes` or `animation:` in the cinematic route. If a test fails after an intended change, ask the user whether the contract changed before you edit the test.

## Design records

- Planning and decisions are in `_bmad-output/` (WDS method). The decision history is `_bmad-output/_progress/00-design-log.md`.
- The rocket plan is `_bmad-output/implementation-artifacts/rocket-launch/`. The lotus and petal plans are retired (the lotus was scrapped on 2026-11-24).
- The canonical spec is `_bmad-output/specs/spec-hero-signal-system/SPEC.md`, together with `experience-rules.md` in the same folder.
- Browser evidence (screenshots and recordings) goes in `output/playwright/<feature>/<phase>/`.
- Read the relevant spec or phase file before changing that area. Record accepted decisions in the design log.

## Known state (2026-11-24)

- **Current goal: refinement.** The user called the full experience "perfect" on 2026-11-24. The structure is final: pond → rocket → launch → booster separation → first-stage separation (the upper stage climbs out of frame) → orbit shot → sideways shot → planet flyby (Venus = Alecto, Mercury = placeholder) → sun stop (CV, GitHub, email) → dive into the sun → out of the frog's eye → back to the pond. From here on, only polish what exists: timing, transitions, framing, lighting, performance and small details. Do not add new scenes, effects or content unless the user asks. Each refinement is a small pass, checked in the browser, recorded in the rocket spec and the design log.
- The night pond spec is `_bmad-output/implementation-artifacts/night-pond-opening/00-spec.md`. The rocket and voyage spec (passes 1–11) is `_bmad-output/implementation-artifacts/rocket-launch/00-spec.md`.
- Sound: one frog croak at the end of the sun dive, with a "Sound" toggle (on by default) in the top bar. The file is `public/assets/frog-croak.mp3` (Wikimedia Commons, CC BY-SA 4.0, credited in the Evidence Index footer). If the file is missing the sequence plays silently.
- Rocket rules worth knowing:
  - Launch timing is all in `JOURNEY_TIMING`, measured from the launch click. The tests require the launch to last 20 s or less.
  - The space set sits at `SPACE_SET.origin` (y = 3000). Hard cuts hide the jump. The Earth's edge must stay inside the star sphere, which has radius 60.
  - Space shots turn off the pond's CSS vignette (`--vignette`). Otherwise the sun looks grey.
  - `SpaceScene.jsx` precompiles its shaders at mount with `gl.compileAsync`. Without that, the first cut to orbit freezes for about 2 s in Chromium on Windows (ANGLE). Do the same for any new heavy shader that first appears mid-sequence.
  - Change the rocket's shape or paint only in `RocketUpperStage.jsx`. Two separate copies drifted apart before.
  - Hidden sets still sit in the scene (the space set rests at the origin, over the pond's rocket reflection). The canvas ignores pointer hits on hidden objects (`visibleOnlyEvents` in `DarkPoolScene.jsx`); keep it, or hidden meshes block the reflection click.
  - The frog-return shot starts millimetres from the pupil, so poses can set `near`; `CameraRig` applies it (default 0.1).
- Capture scripts: run Playwright with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`. Check long frame gaps (over 50 ms), not just average fps. Screenshots taken during the launch stall frames and skew the fps numbers.
- If the route falls back to Evidence right after an edit, Vite may have served a half-written file. Touch the file and reload.
- The old dark-pool water and cursor-pearl code in `DarkPoolScene.jsx` is unused. Remove it once the user accepts the pond.
- Six outdated tests were removed at the user's request.
- Run only the test files related to a change, never the full suite.
- Screenshots use Playwright (a dev dependency) with the local Chromium at `%LOCALAPPDATA%/ms-playwright/chromium-1243`, because the browser pane may be hidden.
- The CV was originally blocked because the PDF conflicted with the approved role and repeated claims the source audits had withheld. Nothing records that this was resolved.

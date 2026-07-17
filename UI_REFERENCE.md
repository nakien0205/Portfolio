# Portfolio UI reference

Use this guide to name an element precisely when giving feedback. It describes the **current Vite site**. The active implementation is in `src/`; old Framer planning material is not part of the site.

## Quick vocabulary

| What you see | Say this | Code name and location |
| --- | --- | --- |
| The field of small moving dots behind the hero | **signal-particle field** or **dot field** | `SignalParticles` in `src/components/SignalScene.jsx` |
| The large circle with crosshairs and `PROBE / 01` | **screen reticle** | `.screen-reticle`, inside `.probe-anchor`, in `src/App.jsx` and `src/styles.css` |
| The invisible state that drives that marker and the 3D field | **the probe** (singular) | `probeRef` in `src/App.jsx` |
| The wire-frame square and rings that sit under the reticle | **detection target** | `DetectionTarget` in `src/components/SignalScene.jsx` |
| The grid of semi-transparent square tiles | **feature stack** or **feature tiles** | `FeatureStack` in `src/components/SignalScene.jsx` |
| The linked circles in the final hero state | **decision graph** | `DecisionGraph` in `src/components/SignalScene.jsx` |
| The four corner brackets around the hero | **instrument corners** | `.instrument-corners` in `src/App.jsx` and `src/styles.css` |
| The small numbers at the bottom of the hero | **stage telemetry** | `.stage-meta` in `src/App.jsx` |
| The faint horizontal TV-like texture across the hero | **scan-line overlay** | `.hero-stage::after` in `src/styles.css` |
| The thin orange bar at the far right of the page | **scroll progress rail** | `.progress-rail` / `.progress-fill` in `src/App.jsx` |
| The vertical bars behind the footer headline | **footer signal bars** | `.footer-signal` in `src/App.jsx` and `src/styles.css` |

`probe` does **not** mean every dot. It is the one shared input state for the reticle and the interactive 3D scene. The code has no plural `probes` object.

## Page map

```text
Page shell
|- Skip link (keyboard only until focused)
|- Fixed header
|- Scroll progress rail
|- Hero: The Unseen Layer
|- Selected Work
|- Open Laboratory
|- Working Principle
`- Contact footer
```

## Global chrome

| Element | What it does | Code location |
| --- | --- | --- |
| **Skip link** | A hidden-until-focused keyboard link to Selected Work. | `index.html` → `.skip-link` in `src/styles.css` |
| **Header** | Fixed top bar containing the NTK home link, Work/Laboratory/Contact links, and availability link. | `Navigation` in `src/App.jsx` → `.site-header` |
| **Monogram** | `NTK` link back to the page top. | `.monogram` in `Navigation` |
| **Primary navigation** | Anchor links to the three named page sections. Hidden below 900px wide. | `Navigation` → `.site-header nav` |
| **Availability indicator** | Orange pulsing dot plus the email link and availability label. | `.availability` in `Navigation` |
| **Scroll progress rail** | Fixed visual-only page-progress indicator; GSAP scales its fill as the page scrolls. | `.progress-rail` and `.progress-fill` in `src/App.jsx` |
| **Focus ring** | Orange keyboard focus outline for links. | `:focus-visible` in `src/styles.css` |

## Hero: The Unseen Layer

The hero is a sticky scroll sequence. On normal motion it occupies 300 viewport heights on desktop and 280 on screens at or below 900px. The header remains above it.

### Visual layers, from back to front

| Layer | What it is | Code location |
| --- | --- | --- |
| **Hero base** | Dark blue-green gradient and a soft central glow. | `.hero-stage` |
| **Field image** | A low-opacity Maritime SAR prediction image that appears during the scan beat, then fades out. | `.field-image` in `src/App.jsx`; `/assets/sar-prediction.jpg` |
| **Field wash** | Dark radial and vertical gradients that keep text readable over the scene. | `.field-wash` |
| **Signal scene** | The one React Three Fiber canvas. It contains the dot field, detection target, feature stack, decision graph, and camera. | `SignalScene` in `src/components/SignalScene.jsx` |
| **Scan-line overlay** | Subtle horizontal scan lines and dark side vignettes. | `.hero-stage::after` |
| **Instrument corners** | Four static corner brackets. | `.instrument-corners` |
| **Screen reticle** | Orange circle/crosshair labelled `PROBE / 01`. It follows a fine pointer, then settles back to its scroll position. | `.probe-anchor` / `.screen-reticle` |
| **Hero copy** | The current text beat. It always sits above the graphics. | `.hero-copy-layer` and `.beat` |
| **Stage telemetry** | Coordinates and `FRAME / LIVE` metadata along the bottom. | `.stage-meta` |

### The three hero beats

| Beat | Visible content | Visual state | Code name |
| --- | --- | --- | --- |
| **Opening** | `The Unseen Layer`, thesis, and `Scroll to resolve`. | Dot field and reticle establish the system. | `.beat-intro` |
| **Scan** | `What looks empty is not empty`, three SAR metrics, and model-interior support text. | SAR image fades in; feature tiles and detection target are visible. | `.beat-scan` |
| **Decision** | `A prediction is useful only when it can act`, evidence statement, and `Enter selected work`. | Decision graph takes over; the field image is gone. | `.beat-resolution` |

The text beat choreography and pointer/scroll probe behavior live together in the `useGSAP` block in `App`. The 3D objects respond to the same values inside `SignalScene`.

### Signal-scene objects

| Object | Plain description | Behavior |
| --- | --- | --- |
| `FrameController` | The scene's input smoother. | Turns probe movement and hero scroll progress into damped motion values; requests a new canvas frame only while something is moving. |
| `CameraRig` | The virtual camera. | Shifts viewpoint from field to decision state; pointer influence is disabled in low quality. |
| `SignalParticles` | The dot field. | A generated grid of Three.js points. Dots separate and change from sonar blue-green toward foam and orange near the settled probe. |
| `DetectionTarget` | The tracked-object marker. | Wire-frame box plus inner/outer rings that follow the probe. |
| `FeatureStack` | The model-interior grid. | Semi-transparent tiles that appear in the scan part of the story and leave before the decision state. |
| `DecisionGraph` | The decision-system network. | Linked nodes that fade in during the final hero state. |

### Hero interaction rules

- **Scroll** changes the chapter, probe anchor, scene state, and progress rail.
- **Mouse or trackpad on a fine-pointer device** moves the reticle and briefly disturbs the nearby particles. Leaving the hero returns it to the scroll anchor.
- **Touch and narrow screens** use the scroll story but not pointer-following.
- **Reduced motion** removes the canvas and field image, turns off the sticky scroll choreography, and lays the three beats out as readable static content.
- **Low quality** is used at or below 900px: fewer particles and feature tiles, lower pixel ratio, and no pointer camera bias.

## Selected Work

This is the light paper-coloured project area: `#selected-work` and `.selected-work` in `src/App.jsx` / `src/styles.css`.

| Element | What it means | Code location |
| --- | --- | --- |
| **Section intro** | Eyebrow, large `Systems built...` title, and short selection statement. | `.section-intro` |
| **Project band** | One full project entry with a top line, project copy, visual, proof row, and evidence note. | `ProjectBand` → `.project-band` |
| **Project topline** | Project code at left; discipline/role at right. | `.project-topline` |
| **Project copy** | Project title, description, and external `Inspect repository` link. | `.project-copy` and `.text-link` |
| **SAR evidence image** | The only real project image. It has a technical caption and a modest hover zoom. | `.project-image`; `/assets/sar-prediction.jpg` |
| **Recommender visual** | Seven-column abstract bar/grid display. It is not a product screenshot. | `.project-visual.abstract-1` |
| **Snake visual** | Abstract tiled field with a few orange circular cells. It is not a game screenshot. | `.project-visual.abstract-2` |
| **Proof row** | Four short evidence claims for that project. | `.proof-row` |
| **Evidence note** | Qualifies the kind and strength of the displayed evidence. | `.evidence-note` |

The `projects` data array in `src/App.jsx` is the single source for project text, links, visual choice, proof labels, and notes. Its current entries are Maritime SAR, Kiosk Recommender, and Snake, learning.

## Open Laboratory

This is the dark section at `#laboratory`.

| Element | What it means | Code location |
| --- | --- | --- |
| **Lab heading** | `Experiments, not decorations.` plus its supporting sentence. | `.lab-heading` |
| **Experiment index** | Six external project links: Vietnamese NER, Speech emotion, Face attendance, Alecto, Legal dataset, and Intent recognition. | `experiments` array → `.experiment-index` |
| **Experiment row** | Number, project title, field, and outward arrow. On hover it inverts to a light background and moves inward. | `.experiment-row` |

At 560px and below, the field label is intentionally hidden to keep each row legible.

## Working Principle

The orange statement block between the lab and footer.

| Element | What it means | Code location |
| --- | --- | --- |
| **Principle quote** | The main working-principle statement. | `.principle-grid blockquote` |
| **Principle notes** | `01 / Reproducibility`, `02 / Evaluation`, and `03 / Useful systems`. | `.principle-notes` |

## Contact footer

| Element | What it means | Code location |
| --- | --- | --- |
| **Footer signal bars** | Thirty-two decorative bar-chart/equalizer bars behind the footer copy. | `.footer-signal` |
| **Footer headline** | `Build the next useful model.` | `.site-footer h2` |
| **Contact links** | Email, GitHub, LinkedIn, and CV. They invert on hover. | `.footer-links` |
| **Footer bottom line** | Name, role, and copyright. | `.footer-bottom` |

## Where to change things

| You want to change... | Start here |
| --- | --- |
| Names, sentences, project evidence, links, lab entries, or footer links | `src/App.jsx` |
| Hero timing, scroll states, pointer response, or reveal timing | The `useGSAP` block in `src/App.jsx` |
| The dot field, reticle-following 3D target, feature tiles, network, camera, or quality level | `src/components/SignalScene.jsx` |
| Colour, type, layout, responsive breakpoints, visual overlays, hover states, or reduced-motion layout | `src/styles.css` |
| The keyboard skip target, page title, description, or theme colour | `index.html` |
| CV and SAR image files | `public/assets/` |

## Useful feedback examples

- “Make the **screen reticle** calmer when I stop moving the mouse.”
- “The **signal-particle field** is too dense on mobile.”
- “Remove the **feature stack** but keep the **detection target**.”
- “The **scan-line overlay** is distracting; reduce its contrast.”
- “The **Kiosk Recommender abstract visual** should communicate ranking more clearly.”
- “The **project proof row** needs stronger evidence, not more animation.”
- “The **footer signal bars** compete with the headline.”


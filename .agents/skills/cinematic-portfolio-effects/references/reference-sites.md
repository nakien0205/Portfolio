# Reference-site observations

Inspected on 2026-07-15. These are implementation observations, not instructions to clone the sites. Re-check the live pages when exact current behavior matters.

## Unifiers of Japan

URL: https://unifiersofjapan.framer.website

- Framer site with two canvases at inspection time.
- The hero changes with pointer position: the illustrated face reacts, eyes open or shift state, petals appear, and large background type changes.
- Useful principle: make pointer input reveal character or information, not merely tilt a card.
- Portfolio translation: let the ML scene respond by resolving signal, exposing feature layers, or changing confidence—not by copying the face, palette, Japanese theme, or assets.

## Tim Quirino

URL: https://timq.xyz

- Framer portfolio with a Spline scene embedded from `my.spline.design`.
- The 3D hero is an authored scene embedded in the page, not a CSS-only depth effect.
- Useful principle: treat 3D as the hero's primary spatial idea and keep the surrounding interface restrained.
- Portfolio translation: prefer the repo's existing React Three Fiber scene so the code, performance controls, and fallbacks remain owned locally.

## Tellet

URL: https://tellet.ai

- Framer marketing site with a long, highly choreographed page and layered product-story sections.
- The page contains repeated media and interface demonstrations, then resolves into the stable hero and product narrative.
- The exact initial entrance sequence could not be captured reliably during the 2026-07-15 inspection. Re-inspect before making claims about its timing or mechanics.
- Useful principle: sequence the thesis, interface, and atmosphere as separate beats; never block access with an ornamental intro.

## Yuna

URL: https://www.yunastories.com

- Framer site using many separate illustration assets rather than a WebGL canvas.
- The inspected DOM included distinct images for a mother reading, moving leaves, a moving cloud, characters, story worlds, and cards, plus gradient sections.
- Useful principle: build depth through responsive foreground, midground, and background art layers with restrained parallax.
- Portfolio translation: use original project imagery, model outputs, maps, plots, or abstracted feature textures. Do not reuse Yuna's illustrations or child-focused composition.

## Shared lesson

The references succeed because each has a dominant interaction language. Select one signature moment for this portfolio, then use smaller effects only to support it.

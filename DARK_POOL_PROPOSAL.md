# Dark Pool Water and Light Proposal

Date: 2026-07-17

## Resolution update — 2026-07-18

Problem 1 is resolved and accepted by the user.

The final implementation uses a 192 by 192 damped GPU height field with vertical velocity. Pointer movement is raycast onto the water and applied as a compact, directional swept stroke. Stroke strength accounts for cursor speed and distance without turning each event into a separate droplet. The surface uses bilinear height sampling so the rendered result does not expose the simulation grid.

Water activity is limited to 54 fixed simulation steps after the latest accepted stroke, about 0.9 seconds at 60 Hz. The buffers are then cleared and demand rendering stops. Lotus cues, activation, idle animation, pointer entry, and focus restoration do not create water disturbances.

Final verification recorded for this resolution:

- 36 of 36 automated tests passed.
- The production build and `git diff --check` passed.
- The 1440 by 900 desktop preview was checked with slow, fast, curved, crossing, and repeated circular strokes.
- A repeated-circle stress check completed without old waves accumulating into an unstable resonance.
- Settled water stopped GPU compute work, and the scene retained one canvas.
- The user reviewed the final browser result and instructed Codex to close Problem 1.

Problem 3 was reopened on 2026-07-18 under the separately approved light-pearl direction below. The user reviewed the result and accepted it as complete on 2026-07-18. This closes Problem 3 only; it does not approve bloom, a reflection render pass, Lotus redesign, production admission, Hub work, or wider WO-D2C work.

## Problem 3 direction update — 2026-07-18

The user rejected the invisible cursor light and its bright cyan surface smear. The approved replacement is a crisp light pearl with a soft edge, a dim contact shadow directly below it, and a restrained teal reflection on the water.

The implementation contract is:

1. Hide the native cursor only while the dormant desktop Dark Pool is ready.
2. Keep one visible pearl aligned to the pointer with a separate hover plane above the water.
3. Project the pearl vertically onto the water for a soft dark contact footprint.
4. Derive a dim teal reflected image from the camera, pearl, and shared simulated-water normals so waves deform the reflection.
5. Keep the real point light short-ranged so it affects the Lotus only when the pearl is close.
6. Fade the pearl, shadow, reflection, and local light when the pointer leaves the pool, enters the Evidence utility, or commits Lotus activation.
7. Preserve one canvas, demand rendering, the accepted water wake, the Evidence fallback, and the no-new-dependency boundary.

This is a deliberate exception to the earlier no-cursor-graphic direction. It does not use path tracing, a planar reflection pass, bloom, a dynamic shadow map, or post-processing. Browser implementation was inspected by Codex and accepted by the user; Problem 3 is resolved.

## Short answer

Problems 1 and 3 are doable in the current React Three Fiber and Three.js application.

I do not recommend adding a new npm library or an MCP server for the first implementation. The installed Three.js package already contains the GPU computation tools needed for propagated water waves. The current GSAP and React Three Fiber stack is enough to direct the interaction.

## Problem 1: water that reacts with believable physics

### Recommended approach

Replace the current decorative sine wave with a small GPU height-field simulation:

1. Store the water height and velocity in two GPU textures.
2. Update the textures with a shallow-wave equation using neighboring texture samples.
3. Raycast the cursor onto the water plane and add a disturbance at that world position.
4. Let the disturbance travel outward, interfere with other waves, lose energy, and settle.
5. Derive surface normals from the simulated height field so the geometry and light respond to the same water state.
6. Run the simulation only while the cursor is interacting or wave energy remains.

This will produce wave propagation and interference that behave like water. It is not a full fluid or computational-fluid-dynamics simulation, so it will not model splashes, foam, or water flowing around complex objects.

Three.js already ships the required `GPUComputationRenderer` add-on and has an official GPU water example:

- <https://threejs.org/examples/webgl_gpgpu_water.html>

### Estimate

- Working prototype: about half to one focused day.
- Browser-tuned implementation with desktop, mobile, cleanup, and fallback checks: about one to two focused days.

The main risk is low-power GPU behavior. The starting target should be a 128 by 128 simulation on capable desktop devices and a lower-cost 64 by 64 or composed static state on weaker devices.

## Problem 3: cursor light and ray-tracing-like reflection

### Approved revised approach

Do not use true real-time ray tracing. It would add high GPU cost and would not make this small local interaction clearer.

Instead:

1. Raycast the pointer onto a hover plane so a small emissive pearl remains visually aligned with the cursor.
2. Project that pearl vertically to the water surface for its contact shadow and reflection origin.
3. Use the simulated water normals from Problem 1 to break and bend the reflected image.
4. Use a bounded Fresnel response to keep the reflection dim while preserving stronger grazing-angle response.
5. Keep a short-range point light only for local Lotus illumination when the pearl is near.
6. Render the pearl with one procedural soft halo; do not add bloom or another full-screen pass.

This should read as ray-tracing-like because the reflected image follows the pearl, camera, and moving water normals. It is not path-traced light.

Useful Three.js building blocks already included in the project are `MeshPhysicalMaterial`, `Reflector`, and the `Water` add-on:

- <https://threejs.org/docs/#api/en/materials/MeshPhysicalMaterial>
- <https://threejs.org/docs/#examples/en/objects/Reflector>
- <https://threejs.org/docs/#examples/en/objects/Water>

### Estimate

- Cursor light and physically based response after the water simulation exists: about half to one focused day.
- Problems 1 and 3 together, including tuning and browser verification: about two to three focused days.

## External help

- New npm library: not recommended for the first pass.
- MCP server: not needed.
- Existing internal guidance: the React Three Fiber, Three.js animation, and cinematic portfolio skills are enough for implementation discipline, but they do not add runtime code.
- Possible later escalation: only consider screen-space reflection or path-tracing libraries if the physically based result fails an agreed visual reference test.

## Proposed order

1. Build and validate the propagated water simulation.
2. Make the water geometry and normals use that one simulation state.
3. Attach the cursor light to the raycast water position.
4. Tune Fresnel and specular reflection.
5. Add the contact shadow and restrained reflected image beneath the visible pearl.
6. Verify desktop pointer alignment, Lotus proximity, activation fade, demand rendering, the Evidence boundary, frame time, and WebGL recovery.

## Acceptance checks

- A cursor disturbance travels away from the cursor after the cursor stops.
- Two disturbances can meet and interfere.
- The water loses energy and returns to stillness.
- A crisp pearl with a soft edge follows the pointer above the water while the dormant scene is ready.
- A dim dark footprint stays vertically beneath the pearl.
- A restrained teal reflected image stays beneath the pearl and deforms with the simulated waves.
- The Lotus receives light only when the pearl is close; there is no broad cyan wash.
- The pearl response fades and the native cursor returns on leave, Evidence utility entry, or Lotus activation.
- The scene keeps one canvas and does not render continuously after the water settles.
- The evidence route remains usable when cinematic rendering is unavailable or reduced motion is preferred.

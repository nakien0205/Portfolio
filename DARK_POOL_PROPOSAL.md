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

Problem 3 remains deferred. This resolution does not approve cursor-light, Fresnel, bloom, reflection, Lotus redesign, production admission, or wider WO-D2C work.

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

### Recommended approach

Do not start with true real-time ray tracing. It would add high GPU cost and would not solve the interaction more clearly than a physically based water shader.

Instead:

1. Raycast the cursor onto the water plane.
2. Move a point or spot light to that world position.
3. Use the simulated water normals from Problem 1 for moving highlights.
4. Add Fresnel response so reflection becomes stronger at grazing angles.
5. Add physically based specular reflection and controlled bloom or glow only around the moving highlight.
6. If the scene later contains objects that genuinely need to appear in the water, test one low-resolution planar reflection pass. Do not add it by default.

This should look ray-traced to a viewer because the reflected highlight will bend and break across the simulated wave normals. It will not be path-traced light.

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
5. Test whether a planar reflection adds visible value.
6. Verify desktop, mobile, keyboard, touch, reduced motion, frame time, and WebGL recovery.

## Acceptance checks

- A cursor disturbance travels away from the cursor after the cursor stops.
- Two disturbances can meet and interfere.
- The water loses energy and returns to stillness.
- The highlight follows the water-plane cursor position, not the screen position.
- The reflected highlight deforms with the simulated waves.
- The scene keeps one canvas and does not render continuously after the water settles.
- The evidence route remains usable when cinematic rendering is unavailable or reduced motion is preferred.

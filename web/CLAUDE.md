<purpose>
# web/

The page around the water. `build.py` joins these files into one document: the solver's wrapper and the world become
the text of a Web Worker, the rest becomes the page's script. Plain JavaScript and GLSL, no imports, no third-party code.
</purpose>

<files>
## Files

| File | Purpose |
|------|---------|
| `page.html` | The template: styles, the control panel, and two slots the build fills (`/*CORE*/`, `/*PAGE*/`). |
| `solver.js` | Worker. `solver()`: instantiates the module from the base64 the build places above it and returns its verbs and views of `a`, `phi`, `heights`. The one JavaScript file that knows the field's size. |
| `world.js` | Worker. Everything that chooses hits: the seeded `Rain`, the press, a drop's terminal speed and crater width; plus `World` (settings, step, reading, sleep) and the message table. |
| `camera.js` | Page. One parallel projection and its inverse on a level plane. |
| `render.js` | Page. The WebGL2 renderer and both shaders: instanced pillars in one draw call, edges by distance in the fragment shader. |
| `page.js` | Page. Settings and controls, the worker's plumbing, layout of the pillars, `sample` (height, brightness, tone per pillar), the press, the frame loop, `fail`. |
</files>

<contracts>
## Contracts

- **The page never holds the field.** It gets `rows` by `rows` heights and velocities and nothing else. Display settings
  act on that copy (law 3).
- **`sample` and `colours` are the prototype's arithmetic, exactly.** `t21` compares their output with the prototype's,
  pillar for pillar. A change to the look is the owner's decision, and `t21` will fail until the prototype is no longer
  the reference.
- **One way to fail:** `fail` in `page.js`. No `catch` that continues, no fallback renderer, no fallback solver.
- **Each `/*HOOK*/` slot is filled only by the test build** (`test/hook_page.js`, `test/hook_world.js`). The shipped page
  has no door into the field, and its script leaves no globals.
- No `</script` may appear in any of these files: the build asserts it.
- Messages and controls are documented in `docs/INTERFACE.md`; change both together.
</contracts>

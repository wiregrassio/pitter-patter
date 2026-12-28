# Interface

What Pitter-Patter exposes, as built at the end of phase 1. Every row names where it is enforced. One section, the
element, is still a guess and is tagged `[PROPOSED]`; its decisions live in `docs/BACKLOG.md` under Open decisions.

<boundaries>

## The boundaries

Two exist, from the inside out. Each is a closed vocabulary (law 2): if a thing cannot be said in it, it cannot be done.

| Boundary | Between | Carries |
|---|---|---|
| Solver exports | the WebAssembly module and whatever drives it | numbers, and pointers into the module's memory |
| Worker messages | the worker and the page | settings, presses, readings |

A third, the custom element and its attributes, is phase 4. Until then the page with its control panel is the outermost
surface, and it is described under Controls.

</boundaries>

<solver>

## Solver exports

`solver/src/lib.rs`. Plain functions over numbers: no binding generator, no strings, no allocation. Units are SI: metres,
seconds, kilograms. Positions are in tank widths, 0 to 1 across the tank.

| Verb | Shape | Meaning |
|---|---|---|
| `tune` | `(gravity, tau, bounce, depth, viscosity, dt)`, all `f64` | Set the water: gravity in m/s^2, a decay time constant in seconds shared by every mode (0 means none), wall bounce 0 to 1, depth in metres, kinematic viscosity in m^2/s, the step in seconds. Rebuilds the per-mode multipliers when anything but the bounce changed. **Must be called before any other verb:** the first call also lays the transform's tables. |
| `hit` | `(x, y, momentum, width)`, all `f64` | Add one Gaussian parcel of momentum (kg m/s) of the given width (one standard deviation, metres). Its mirror images in the walls land with it, weighted by the bounce. The only load. |
| `step` | `()` | Advance every mode one step, exactly. Knows nothing of walls: alone, the box is periodic. |
| `wall` | `()` | Rewrite the margin from the tank's mirror image. Called after `step` when the tank has walls. |
| `still` | `()` | Flat water. |
| `read` | `(rows: u32) -> f64` | Fill `heights` with `rows` by `rows` block means of the tank's height, and return the largest height magnitude of any node. `rows` must divide the tank's node count. |
| `heights` | `() -> *const f32` | Where the block means are, row by row. |
| `field` | `() -> *mut f64` | Where the field is: `a` (box by box, 512 by 512 in the product, row by row), then `phi` the same. For checking against the oracle and for setting a state directly. The page and the worker never call it. |

The module also exports its `memory`. The product's field is 256 nodes of tank inside a 512 box. The tank's size is
fixed when the crate is compiled (`N`, and `M` twice that): 256, or the `TANK` environment variable, which must be a power
of two and at least 16 or the crate does not compile. The build writes the same number above `web/solver.js`, the one
JavaScript file that knows the layout, and above the page's script, whose rows control runs from 16 up to it. Only 256
is checked against the oracle.

**Imports.** Seven functions of the host's `Math`: `sqrt`, `exp`, `sin`, `cos`, `tanh`, `sinh`, `hypot`. The import object
is `{ Math }`. They are called when tuning and once per sample of a hit's Gaussian, never inside `step`. Why: `core` has
none of them and the crate depends on nothing (`docs/DESIGN.md`, The split).

**Not in the vocabulary, on purpose:** rain, a random stream, pointers, velocity, sleep, pillars, the look. The solver does
not know what a raindrop is.

**Trust.** The solver trusts its caller. Arguments are not validated or clamped (law 4): a negative width, or a `rows`
that does not divide the field, is the caller's bug and may produce garbage or a trap.

**Requires** a host with WebAssembly's 128-bit vectors (`simd128`). There is no second module for hosts without them.

</solver>

<worker>

## Worker messages

`web/world.js`. The worker holds the solver, the rain, the presses, and the rule for sleep. Each message is an object
with a field `t` naming it.

| To worker | Fields | Meaning |
|---|---|---|
| `set` | `set`: any of `rain` (drops/s), `drop` (mm), `dspread`, `gspread` (percent of the mean), `stiff` (percent of 9.8 m/s^2), `damp` (s, 0 for none), `wall` (0 to 1), `calm` (true: no rain whatever the rate) | Merge into the settings and `tune`. |
| `reset` | `seed` | Flat water, no presses, and the random stream restarted from `seed`. |
| `still` | | Flat water; the stream and the presses carry on. |
| `press` | `id`, `x`, `y` | A finger bears down at a place, or an existing one moves there. One hit per step while it is held. |
| `lift` | `id` | That finger lets go; its force eases out. |
| `step` | `n`, `rows`, `id` | Advance `n` steps (0: only look) and answer with a reading at `rows` by `rows`. |

| To page | Fields | Meaning |
|---|---|---|
| `frame` | `h`, `v` (`Float32Array`, transferred), `rows`, `active`, `steps`, `n`, `ms`, `id` | Heights in metres (the mean of the last two steps) and vertical velocities in m/s (their difference); whether the water is awake; the step count; and the worker's own time per step for this request, in ms. |

The page owns the step clock: it asks for one step per frame at 60 a second, with at most two requests in flight, and
stops asking when `active` is false (`web/page.js`, `frame`). The worker decides `active`: flat water sleeps at once, and
water under 2e-7 m for 240 readings is cleared to flat and sleeps (`web/world.js`, `World.read`).

**Test build only** (`test/hook_world.js`, absent from the shipped file): `drop` (`d`, `x`, `y`: one drop of a given
diameter at a given place) and `dump` (answers with copies of `a` and `phi`).

</worker>

<controls>

## Controls

`web/page.html`, `web/page.js`. Ranges are the prototype's; the defaults are the owner's (`docs/DECISIONS.md`, D30). The page keeps its
settings in the address after `#`, so a reload or a shared link restores them; `seed` in the address fixes the rain.

| Control | Range | Default | Reaches the water |
|---|---|---|---|
| rows | 16, 32, 64, 128, 256 | 256 | no |
| wall bounce | 0 to 1, step 0.05 | 0.5 | yes |
| rain | on, off | on | yes |
| drops | 0.25, 0.5, 1, 2, 5, 10, 20, 50, 100 per second | 2 | yes |
| drop size | 2.5 to 25 mm | 5 | yes |
| size spread, timing spread | 0 to 50 percent of the mean, shown as the real deviation in mm and seconds | 30 | yes |
| stiffness | 10 to 100 percent | 100 | yes |
| damping | none, 50, 20, 10, 5, 2, 1, 0.5 s | 5 | yes |
| still the water | button | | yes |
| max displace | 5 to 100 mm | 25 | no |
| scale | 1 to 25 times | 25 | no |
| shimmer | 0 to 200 percent | 100 | no |
| colour | 0 to 200 percent | 0 | no |
| line, gap | 1 to 10, 0 to 40 percent of pitch | 6, 20 | no |
| theme | dark, light | dark | no |
| reset | button | | yes |

A press on the water is a pointer held down on the stage: a steady force under each pointer, dragged and released.
Reduced motion in the browser sets `calm`, so no rain falls.

**Failure.** One behaviour for every way the page can break: no WebGL2, a shader that does not compile, a module that
does not instantiate, an error in the worker, a non-finite reading. The page stops, removes the canvas, and reports once
on the console and in the status line (`web/page.js`, `fail`; `web/render.js` throws on a missing context). There is no
second renderer and no second solver.

**Lifecycle.** Opens asleep on flat water: one draw, no steps. A hidden tab gets no frames from the browser, so it takes
no steps. Nothing is saved but the address.

</controls>

<element>

## The element

`[PROPOSED]` Phase 4: `<pitter-patter>`, a custom element whose attributes are the whole interface. Names would follow the
controls above (`rain`, `rate`, `drop`, `size-spread`, `timing-spread`, `stiffness`, `damping`, `rows`,
`max-displacement`, `scale`, `shimmer`, `colour`, `line`, `gap`, `theme`, `seed`), plus `pointer` (`off`, `wake`, `stone`:
phase 3), `backdrop` (phase 2), and `wall-bounce` for as long as walls exist. Nothing of it is built.

</element>

<test-hook>

## Test hook

`test/hook_page.js`, spliced into the page's script by the test build and absent from the shipped file, so the shipped
page has no door into the field. It sets `window.T`:

| Member | Meaning |
|---|---|
| `run(n)` | Ask the worker for `n` steps; resolves with the `frame`. |
| `dump()` | Resolves with copies of `a` and `phi`. |
| `send(m)` | Post any message to the worker. |
| `pause(on)` | Stop the page's own stepping, so a check owns the clock. |
| `drawn()`, `heights()`, `tones()` | What the picture was last handed per pillar: height in mm, height on screen, tone index. |
| `view()`, `stat`, `set`, `top` | The last reading; counts and timings; the settings object; the view's ceiling in mm. |
| `where(x, y)` | The client position of a point on the water, for synthetic pointer events. |
| `png()` | Draw and return the canvas as a data URL in one task. |
| `finish()` | Draw, then read one pixel back, which waits for the GPU to have finished. For timing. |
| `glue()` | The worker's own text instantiated on the page, for its `Rain` and `SETTINGS`. |
| `gpu()` | The renderer string WebGL reports. |

It also exposes the page's `$` and `toSlider`, which the runner's `put` uses to move a control as a person would.

</test-hook>

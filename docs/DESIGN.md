# Design

Mechanism and rationale, as built at the end of phase 1: the walled tank, rain, and the press, a port of the private
JavaScript prototype with nothing added. What later phases add or change is tagged `[PROPOSED]`, and each open choice has
an entry in `docs/BACKLOG.md`. Laws are `docs/PHILOSOPHY.md` by number. The contract
surface is `docs/INTERFACE.md`.

<the-water>

## The water

Linear waves on water of even depth, solved by modes. State is two real arrays on a square periodic box: `a`, height above
rest in metres, and `phi`, the surface potential. For a wave mode of wavenumber `k`:

```
a'   =  K phi        K = k tanh(k depth)
phi' = -G a          G = g + (sigma / rho) k^2
```

Each mode is a harmonic oscillator of frequency `sqrt(K G)`, so one step of any length is an exact rotation, times a decay.
There is no stability limit and no error that grows with the step. Long waves outrun short ones, and ripples finer than
about 17 mm are carried by surface tension, because the equations say so and nothing was simplified away.

| Quantity | Value |
|---|---|
| Density, surface tension, viscosity | 1000 kg/m^3, 0.072 N/m, 1e-6 m^2/s |
| Depth | 40 mm, fixed |
| Step | 1/60 s |
| Stiffness | gravity as a percent of 9.8 m/s^2 |
| Damping | viscous and bottom drag per mode, plus one decay time constant shared by all modes |

Packing `a + i phi` into one complex array makes a step one forward transform, one multiply per mode, one inverse. The
transform is the project's own radix-2; law 4 rules out a library.

Why modes and not the usual neighbour-averaging ripple: that trick has one wave speed and so the wrong picture. Why not a
finite-difference wave equation: it needs small steps and still disperses wrongly at the grid scale. The modal update is
exact for the linear problem at any step, which is the claim the oracle checks (law 1).

What it cannot do, by construction: breaking waves, splashes, anything nonlinear, and an uneven bottom, since depth enters
as one multiplier per mode, the same everywhere.

</the-water>

<the-hit>

## The hit

The one load (law 2). A hit adds a Gaussian of momentum to `phi`: place, total momentum, width.

| Source | How it chooses hits | Phase |
|---|---|---|
| Raindrop | diameter gives terminal speed, momentum, and a width of half the crater radius its energy digs, never narrower than one node | 1 |
| Press | a steady force under a pointer, applied as one hit per step, eased in and out | 1 only, then removed |
| Wake | hits along the pointer's path, momentum proportional to distance travelled since the last step, so a still pointer adds nothing | `[PROPOSED]` 3 |
| Stone | one hit at a click, sized by a stone parameter | `[PROPOSED]` 3 |

A wake's momentum per millimetre and a stone's size are tuning constants on the page side. They are looks to be set by eye
with the owner, and they are not physics claims.

</the-hit>

<randomness>

## Randomness

One seeded stream feeds every random quantity, so a seed reproduces a run exactly. One rule shapes every draw: a Gaussian
redrawn beyond two deviations, spread given as a share of its mean (0 to 50 percent, so nothing goes negative). The cut
leaves 0.88 of the nominal deviation, and the page shows that real figure in millimetres and seconds. The number of
pillars never reaches the physics, so the same seed gives the same field at any row count.

</randomness>

<boundaries>

## Boundaries: walls, then wrap

Phase 1 is a 1 m tank inside a 512 by 512 box: 256 nodes of tank, a hidden margin each side. Walls are made in the margin:
`margin = echo + (field - echo) x sponge`, where the echo is the mirror image of the tank scaled by the bounce setting, and
loads are mirrored with the same weight. Phase 1 keeps this unchanged, because phase 1 is parity.

`[PROPOSED]` The product field wraps. A transform solver is periodic by nature: drop the wall step and the margin, and a
256 by 256 box is all water, tiling without a seam. Same detail, about a quarter of the arithmetic. The oracle already has
this case. Consequences, accepted: a ripple leaving one edge enters the opposite one, and with damping at none it
circulates forever (law 4: the caller's choice). Whether walls survive as a second mode is an open decision; the
recommendation is to delete them once wrap passes its checks, since two boundary modes are two products.

</boundaries>

<the-split>

## The split: solver, worker, page

| Part | Holds | Knows nothing about |
|---|---|---|
| Solver | `a`, `phi`, the transform, tune, hit, step, read | the page, time, pointers, rain |
| Worker glue | the solver, the rain stream, the step clock, sleep | the DOM, the look |
| Page | settings, pointer, block-averaged heights and velocities, the renderer | `a` and `phi` |

The solver is a Rust crate compiled to WebAssembly (`solver/`): `no_std`, no dependencies, no allocator, exporting eight
plain functions over numbers and pointers into its own memory, with no binding generator. All its state is one zeroed
static, sized at compile time. It runs in a worker started from a Blob, with the module embedded in the page as base64,
so the built file opens from disk. The worker reads results straight out of the module's memory.

Rain's seeded draws, the press, and sleep live in the worker glue (`web/world.js`), not the solver. That kept the
solver's verbs to `tune`, `hit`, `step`, `wall`, `still`, and `read`, and it is law 2 taken literally: the solver does
not know what a raindrop is. `step` advances the modes and `wall` makes the walls, as two verbs, so the periodic box can
be checked with walls off and phase 2 can drop walls by no longer calling one.

**The module's only imports are seven functions of the host's `Math`.** `core` has no square root, exponential, or
trigonometry, and the crate may depend on nothing. Importing them adds no code, keeps them out of the step (they are
called when tuning and when placing a hit), and has a second use: the per-mode multipliers are computed by the same
functions, in the same order, as the prototype's, so the two fields can be compared bit for bit, and they agree.

**Two numbers at a time.** Every hot loop (the transform's butterflies, the per-mode update) is written once over a lane
type that is a pair of `f64` under WebAssembly's 128-bit vectors and a single `f64` without (`solver/src/lane.rs`). Each
lane rounds as a lone `f64` would, so the vector build and the scalar build produce the same field to the last bit. The
product is the vector build. Letting the compiler vectorise the scalar loops by itself was measured and was slower than
not vectorising at all (`docs/OPERATION.md`).

What crosses to the page is a reading: per pillar, the mean height of its block of nodes, and vertical velocity from two
consecutive readings. The picture is built from that and nothing else (law 3).

**Sleep.** Flat water sleeps at once. Water under 2e-7 m for 240 steps is cleared to exactly flat and sleeps. Asleep means
no steps, no messages, no draws (law 5).

</the-split>

<the-picture>

## The picture

Pillars on a square grid seen from a fixed isometric angle. Per pillar:

- **Height** is `cap + clamp(scale x wave, -cap, +cap)`: the drawn wave is held within the max displacement either side
  of sea level. Clipping at the floor reads as flat-bottomed holes and is a look the owner wants kept.
- **Brightness** is an S curve (tanh) of the capped displacement around a fixed sea-level brightness. Shimmer is its
  steepness, so small motions near sea level show more than changes near the cap.
- **Colour** is the uncapped vertical velocity: rising blue, falling amber, strength and sensitivity from the colour
  setting. `[PROPOSED]` product default is mono (colour 0); colour is the option.

The picture is drawn with WebGL2, written by hand (`web/render.js`): every pillar an instance in one draw call, heights
and tones in a small texture replaced each frame, edges drawn in the shader. No engine. A pillar is one outline slid up
the screen: the upper half of its footprint's silhouette rides at the pillar's height, the lower half stays on the floor,
and the fill between them hides what stands behind. Pillars are drawn from the back, a diagonal at a time, so there is no
depth buffer. A line is a strip one pixel wider than itself; the fragment's distance from the line's centre gives its
coverage, capped so a line thinner than a pixel never covers one whole. Height, brightness, and tone per pillar are
computed on the page exactly as the prototype computed them, and the same numbers come out (`t21`). A fallback renderer
is undecided and not built (`docs/BACKLOG.md`). The reason to leave Canvas 2D: drawn in painter's order it was at its
limit at 128 rows (`docs/OPERATION.md`).

The camera and the frame loop are the project's own (`web/camera.js`, `web/page.js`). The camera is one parallel
projection and its inverse on a level plane. The frame loop runs only while there is something to do.

</the-picture>

<the-backdrop>

## The backdrop

`[PROPOSED]` The element fills the window behind the page's content. The field is an endless plane under a parallel
projection, so it tiles in the tilted view as well as it would from straight above. Scrolling slides the view across the
plane in both directions; the solver's field does not move, the view's offset into it does, modulo the tile. Only pillars
inside the viewport are instanced. A page of any length costs what one screen costs.

Open and unbuilt: how a tile's millimetres map to CSS pixels (which sets how much of a tile one screen shows, and so when
repetition could be seen), the step rate (30 per second is proposed; exact stepping makes it free of error, and input lags
one frame more), and how a touch that scrolls the page relates to a wake. Each is in `docs/BACKLOG.md`.

</the-backdrop>

<verification>

## Verification

Three kinds of claim, three kinds of check.

**Physics against the oracle** (law 1). The oracle is an independent solver in Python with numpy. It is not in this
repository yet (`docs/BACKLOG.md`, Open decisions); the runner is told where its reference fields are by a local file,
and a check without them reports that it did not run. `t01` and `t05` drive the solver alone, on a document with none of
the page's code. Energy is summed by the check from the field, with the check's own transform.

| Check | Pass |
|---|---|
| `t01` Frequency of single waves, 0.85 to 50 cm, and at other gravities and depths | within 0.1 percent of the oracle or the formula |
| `t02` One 5 mm drop at (0.3, 0.62), full field after 1 s and 2 s, bounce 0, 0.5, 1, through the page's worker | within 1 percent rms of the oracle's field |
| `s02` The same drop, the solver alone, driven through its exports | within 1 percent rms of the oracle's field |
| `t05` Bounce 1, no losses, 10 s | energy within 0.1 percent, volume within 1e-6 of the drop's dent |
| `t05` Damping time constant 2 s, after 2 s | energy at `e^-2` of the start |
| `t10` Drop size and timing | deviations as shown match as drawn, within 5 percent |

**Behaviour in a real browser.**

| Check | Pass |
|---|---|
| `t11` Every control at both ends with rain falling, then all at their top | every value finite, every pillar within 0 to twice the cap |
| `t12` 100 drops a second of 5 mm, at 32 and 64 rows | 60 steps and 60 frames a second; 128 rows measured and reported |
| `t13` Everything at its default | opens flat at sea level; no steps and no draws while still |
| `t14` Press, drag, release, two pointers, a press off the field | the dimple follows each pointer and the water settles flat (phase 1; replaced in phase 3) |

Run in headless Chrome by a Python runner; there is no Node on the build machine.

**The look** (`t20`): pictures, judged by the owner's eye. A different rasteriser will not match the prototype pixel for
pixel, so parity of the picture is a human verdict on side-by-side shots, never a pixel diff the builder can tune toward.

**Parity with the prototype** (`t21`). One script runs unchanged on the prototype's page and on the product's, with the
same seed, and the runner compares what each handed its picture for every pillar: height in mm, height on screen, tone.
Pass is no tone differing and no height differing by 0.001 mm. This is not a physics check (the oracle is that); it is
the evidence that the port changed nothing.

**Step time** (`b01`, `b02`) is measured, not passed or failed: the solver alone, and inside the page's worker.

Every check runs against three builds of the solver: the product, the same Rust without vectors, and a JavaScript
baseline behind the same eight verbs (`test/baseline/`). The last two exist to be measured against.

</verification>

# Design

Mechanism and rationale. Pre-code: the water, the hit, randomness, walls, the split, and the pillar picture are described
as they work in the private JavaScript prototype the product is ported from; what the product adds or changes is tagged
`[PROPOSED]`, and each open choice has an entry in `docs/BACKLOG.md`. Laws are `docs/PHILOSOPHY.md` by number. The contract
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

`[PROPOSED]` The solver is a Rust crate compiled to WebAssembly: `no_std`, no dependencies, exporting plain functions over
numbers and pointers into its own memory, with no binding generator. It runs in a worker started from a Blob, so the built
file opens from disk. The worker reads results straight out of the module's memory. Rain's seeded draws live with the
solver or the glue, whichever keeps the exported verb set smaller; decide when porting.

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

`[PROPOSED]` The product draws with WebGL2, written by hand: every pillar an instance in one draw call, heights and tints
in a small texture updated per frame, edges drawn in the shader. No engine. A fallback renderer is undecided and not part
of the first build (`docs/BACKLOG.md`). The reason to leave Canvas 2D: drawn in painter's order it holds 60 frames a second
to 64 rows and is at its limit at 128 (`docs/OPERATION.md`).

`[PROPOSED]` The camera and the frame loop are the project's own. The maths needed is one parallel projection and its
inverse on a plane.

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
repository yet (`docs/BACKLOG.md`, Open decisions).

| Check | Pass |
|---|---|
| `t01` Frequency of single waves, 0.85 to 50 cm, and at other gravities and depths | within 0.1 percent of the oracle or the formula |
| `t02` One 5 mm drop at (0.3, 0.62), full field after 1 s and 2 s, bounce 0, 0.5, 1 | within 1 percent rms of the oracle's field |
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

The solver is also tested without a page: the same WebAssembly bytes, driven directly, against the same oracle fields.

</verification>

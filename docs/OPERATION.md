# Operation

Building, testing, using, and measuring Pitter-Patter as it stands at the end of phase 1. Every measured number for the
project lives here, with the conditions that produced it.

<build>

## Build

```
python3 build.py            # the product
python3 build.py --scalar   # the same source without vectors, for measuring
```

Needs Docker and Python 3 on the host, and nothing else: no Rust, no Node. The build:

1. scans the project's own files for em and en dashes and stops if it finds one;
2. builds the image `pitter-patter-build` from `Dockerfile` (the official `rust:1.99.1-alpine` image at a pinned digest,
   plus the `wasm32-unknown-unknown` target, `rustfmt`, and `clippy`). The first build of the image needs the network;
3. runs `cargo fmt --check` and `cargo clippy -- -D warnings` in the container, and stops on either;
4. compiles `solver/` in the container with `-C target-feature=+simd128` into `target/`;
5. writes `dist/solver.wasm` and `dist/pitter-patter.html`: one file with the module embedded as base64 and the worker
   started from a Blob.

`dist/` and `target/` are generated and ignored.

</build>

<test>

## Test

```
python3 test/run.py                    # every check, against the product
python3 test/run.py --solver scalar    # against the same Rust without vectors
python3 test/run.py --solver js        # against the JavaScript baseline solver
python3 test/run.py t02 t14            # only checks whose names contain these
python3 test/run.py p12_prototype      # check 12 on the prototype's own page, for the baseline
python3 test/sides.py                  # prototype pictures beside product pictures, after t20 has run
```

Needs Chrome at its usual place on macOS. Each check gets its own headless Chrome (device scale 2, window 1400 by 900)
and up to 100 s. Three run at a time; the timed ones (`t12`, `b01`, `b02`, `b03`) run after the rest, one at a time. A full
run takes about three and a half minutes and writes `test/out/results-<solver>.txt`; pictures land in `test/out/`.

**Private inputs.** `test/local.env` (ignored by git) gives the runner four paths, one `NAME=path` per line:

| Name | What | Needed by |
|---|---|---|
| `ORACLE_FIELDS` | the oracle's reference fields, a script that defines `REF` | `t01`, `t02`, `t05`, `s02` |
| `PROTOTYPE` | the prototype's built page | `t21`, `p12_prototype` |
| `PROTOTYPE_SHOTS` | a directory of the prototype's pictures | `test/sides.py` |
| `SEAL` | a sha256 list of files that must not have changed | the seal line at the top and bottom of every run |

A check whose input is missing reports `NOT RUN`. Until the oracle is published (`docs/BACKLOG.md`, Open decisions), a
fresh clone can run the behaviour checks and the benches and nothing that touches physics.

</test>

<use>

## Use

Open `dist/pitter-patter.html` in a browser, from disk. Turn the rain on, or press and drag on the water. The controls
are listed in `docs/INTERFACE.md`. The address after `#` holds the settings; add `seed=<number>` to it to repeat a run.

There is no element to put in another page yet. That is phase 4.

</use>

<requirements>

## Requirements

Enforced by the code, each failing the same way: the page stops, removes the canvas, and prints one console line
(`web/page.js`, `fail`).

| Requirement | Where it is needed |
|---|---|
| WebGL2 | `web/render.js` |
| WebAssembly with 128-bit vectors (`simd128`) | the module will not instantiate without them |
| Web Workers started from a Blob URL | `web/page.js` |

Tested in Chrome 159 only. No other browser, no phone, and no real touch screen has run it.

</requirements>

<measured>

## Measured numbers

Conditions for every number in this section unless a row says otherwise: Apple M4, macOS 15.7.2 (power source not recorded);
Google Chrome 159.0.8154.113, headless (`--headless=new`), device scale 2, window 1400 by 900, WebGL2 through ANGLE on
Metal; 2026-12-24; solver compiled by rustc 1.99.1 (58cf8f9c3, LLVM 23.1.1) at `opt-level = 3` with `lto`; a 512 by 512
box at 60 steps a second. Raw output: `test/out/results-*.txt` and `test/out/timed-*.txt` (generated, not tracked).

### Physics against the oracle

Identical to the digits shown on all three builds of the solver (product, scalar, JavaScript).

| Check | Measured | Threshold |
|---|---|---|
| `t01` single-wave frequency, 0.85 to 50 cm, 16 cases | largest error rounds to 0.00000 percent | 0.1 percent |
| `s02` full field after one drop, solver alone, 1 s and 2 s, bounce 0, 0.5, 1 | 0.000003 percent rms, all six | 1 percent rms |
| `t02` the same through the page's worker | 0.000003 percent rms, all six | 1 percent rms |
| `t05` energy kept, bounce 1, no losses, 10 s | 1.00000000 | within 0.1 percent |
| `t05` volume drift over the same 10 s | 7.08e-16 of the drop's dent | 1e-6 |
| `t05` energy after 2 s at a 2 s time constant | 0.135335 of the start | `e^-2` = 0.135335, within 0.1 percent |
| `t10` spreads as shown against as drawn | deviations within 2 percent of the figures shown (which are rounded to two or three digits), means within 0.2 percent | 5 percent, means 2 percent |

The 0.000003 percent is the reference fields' own precision: they are stored as 32-bit floats.

### Parity with the prototype

`t21`: one script, same seed, run on the prototype's page and on the product's. Three scenes (one drop at 0.6 s; rain at
20 a second after 4 s at 32 rows; the same at 64 rows), 6144 pillars in all. Height in mm, height on screen, and tone
index were **identical for every pillar**: largest difference 0, on all three builds of the solver. So the Rust field,
the camera, and the per-pillar arithmetic reproduce the prototype's exactly; what differs is only how the lines are
rasterised.

### Behaviour

| Check | Result |
|---|---|
| `t11` every control at both ends with rain, then all at their top for 10 s, 29 cases | all finite, every pillar within 0 to twice the cap |
| `t13` opens flat and asleep | 1 draw and 0 steps on opening; 0 and 0 over the next 3 s |
| `t14` press, drag, release, two fingers (synthetic pointer events) | dimple 2.890 mm at the finger (meant 3 mm); follows the drag; 2.907 and 2.901 mm under two fingers; 2.346 mm out 0.05 s after release, 0.329 mm at 0.2 s, 0.0000 mm at 15 s; a press off the tank moves nothing |

These match the prototype's recorded figures digit for digit.

### Step time: what one step costs

**Question answered:** how long the arithmetic of one step takes when the processor is kept busy. This is the figure
for comparing solvers.

`b01`: the solver alone on an empty document, one drop in default water, 40 blocks of 10 steps after 50 to warm up.
Four runs per build, each run alone; the table gives the range of the four medians.

| Solver | Whole step (modes, then walls) | Modes alone | Against JavaScript |
|---|---|---|---|
| JavaScript baseline | 6.36 to 6.57 ms | 6.06 to 6.23 ms | 1 |
| Rust, scalar | 4.79 to 5.00 ms | 4.53 to 4.75 ms | 1.3 times faster |
| Rust, two-lane vectors (the product) | 3.20 to 3.25 ms | 2.94 to 3.08 ms | 2.0 times faster |

`b02`, the same inside the page's worker, 120 steps back to back, 20 batches per build over four runs: product 3.30 to
3.44 ms with no rain and 3.33 to 4.11 ms with 100 drops a second; scalar 4.90 to 5.18 and 4.93 to 5.58; JavaScript 6.11
to 7.03 and 6.20 to 7.29.

One historical sample, not reproducible from the current source: letting the compiler vectorise the plain scalar loops
(`+simd128`, no hand-placed lanes) measured 5.52 ms against 4.88 ms for the same loops without it, one run each. Slower.

### Step time: what the page experiences

**Question answered:** the worker's own timing of a step when the page asks for one per frame at 60 a second, which is
how it runs. This is not the same quantity as the table above and must not be compared with it.

| Solver | `t12`, smoothed, rain 100 /s | `b02`, median of 240 single steps |
|---|---|---|
| JavaScript baseline | 7.02 to 7.25 ms | 7.10 to 7.20 ms |
| Rust, scalar | 5.91 to 6.46 ms | 6.00 to 6.30 ms |
| Rust, vectors (the product) | 4.08 to 5.37 ms | 4.00 to 5.10 ms |

Every build reads about 1 ms slower paced than back to back, and the product's paced figure wanders more than the
others. The cause was not measured. A processor that slows or moves the thread between bursts would do it; that is a
guess. What is established: at 60 steps a second the product spends roughly a quarter to a third of each 16.7 ms
frame's worth of one worker thread on the water, and none of the main thread.

### Frames and draw time

`t12`: rain at 100 drops a second of 5 mm; 3 s to settle, then steps and frames counted over 8 s. Run alone. Product:
five runs across the three solver builds with the final renderer. Prototype: its own page under the same runner on the
same day, three runs.

| Rows | Product, frames per second | Product, one draw (page side) | Prototype, frames per second | Prototype, one draw |
|---|---|---|---|---|
| 32 | 59.87 to 60.00 | 0.06 to 0.09 ms | 59.87 to 59.99 | 0.78 to 0.80 ms |
| 64 | 59.99 to 60.11 | 0.14 to 0.17 ms | 59.99 to 60.10 | 2.49 to 2.69 ms |
| 128 | 59.99 to 60.12 | 0.43 to 0.53 ms | 40.27, 50.29, 54.15 | 10.38 to 13.69 ms |

"One draw (page side)" is the time inside the page's draw call: for the product, the per-pillar arithmetic, one texture
upload, and two draw commands; it ends when the commands are handed to the GPU. For the prototype it is the Canvas 2D
calls. Neither includes the GPU's or the compositor's work, so the two columns are the same kind of number and neither
is the whole cost.

`b03`, draw time with the GPU's share forced in by reading one pixel back after each draw, 10 blocks of 20, seven runs:
medians of 1.06 to 2.19 ms at 32 rows, 2.67 to 5.40 ms at 64, 2.25 to 9.83 ms at 128. **This bench is erratic** (64 rows
has read slower than 128 in the same run) and the read-back adds a round trip of its own. Treat it as an upper bound
of loose quality. The claim that the renderer keeps up at 128 rows rests on the counted 60 frames a second, not on a
draw time.

Steps per second in the same runs: 59.98 to 60.00 at every row count for the product. The prototype at 128 rows:
40.40, 50.54, 54.27.

### Sizes

| Thing | Bytes | gzip -9 |
|---|---|---|
| `dist/solver.wasm`, the product | 9,832 | 4,405 |
| the same built `--scalar` | 8,793 | not taken |
| `dist/pitter-patter.html`, the whole shipped page with its control panel | 52,315 | 21,455 |
| the prototype's page, for scale | 68,413 | not taken |

The module's linear memory is about 21 MB at run time, all of it zeroed state, none of it in the file.

### Estimates, not measurements

Nothing below has been built or run.

| Claim | Basis |
|---|---|
| A wrapped 256 by 256 box costs about a quarter of the 512 box per step (about 0.8 ms for the product) | a quarter of the nodes, no wall step; scaled from the 3.2 ms above |
| A mid-range phone is 3 to 5 times slower than the M4 | assumption |
| The packaged element without the control panel is 15 to 30 KB | the page is 52 KB with the panel; the module is 13 KB of that as base64 |

Two earlier estimates are now retired by measurement: "WebAssembly with SIMD is 2 to 4 times faster than JavaScript"
(measured 2.0, at the bottom of the range) and "the shipped file is 15 to 30 KB" (the phase 1 page is 52 KB; the estimate
is restated above for the element).

</measured>

## Larger tanks: what this machine carries

An experiment, not the product. `python3 build.py --tank <nodes>` compiles the solver for another size of tank (a power of two, 16 or more) and
writes `dist/pitter-patter-<nodes>.html`; the rows control then reaches one pillar per node. No check holds any other
tank to the oracle. Measured by `python3 test/run.py --tank <nodes> b01 x01`: Apple M4 (4 performance and 6 efficiency
cores, 16 GB), Chrome 159 headless, device scale 2, window 1400 by 900, product build (vectors), 100 drops a second of
5 mm, counted over 6 s after 3 s to settle. **One run each: a first look, not a distribution.**

| Tank (box) | Rows drawn | Pillars | Steps /s | Frames /s | One step | One draw, page side |
|---|---|---|---|---|---|---|
| 512 (1024) | 32 | 1,024 | 59.99 | 59.99 | 12.93 ms | 0.06 ms |
| 512 (1024) | 128 | 16,384 | 59.98 | 59.98 | 12.88 ms | 0.36 ms |
| 512 (1024) | 256 | 65,536 | 59.99 | 59.99 | 13.02 ms | 1.26 ms |
| 512 (1024) | 512 | 262,144 | 57.99 | 49.99 | 15.85 ms | 5.55 ms |
| 1024 (2048) | 32 | 1,024 | 16.67 | 16.67 | 59.27 ms | 0.08 ms |
| 1024 (2048) | 256 | 65,536 | 16.50 | 16.50 | 60.45 ms | 1.31 ms |
| 1024 (2048) | 512 | 262,144 | 15.66 | 15.66 | 63.42 ms | 4.85 ms |
| 1024 (2048) | 1024 | 1,048,576 | 12.50 | 10.83 | 71.99 ms | 33.91 ms |

- The solver alone on the 1024 box (`b01`): 12.35 ms a whole step, median of 40 blocks of 10. The 512 box is 3.2 ms and
  the 2048 box about 59 ms: 3.9 times and 4.8 times for 4 times the points each.
- A step is 1/60 s of water. Below 60 steps a second the water runs slow: the 1024 tank moves at about a quarter speed.
- The test browser's processes, sampled with `ps` every 3 s during the 1024 run: 107 to 135 percent of one core in
  total, the busiest process 103 to 130 percent, 0.8 to 1.1 GB resident. One core does the water; nine are idle.

### The product at one pillar per node

The rows control reaches 256 on the product's 256 tank. Same machine, browser and method as above (`x01`), three runs
on 2026-12-26: at 256 rows (65,536 pillars) 59.99 to 60.00 steps and frames a second, one step 7.62 to 8.44 ms, one
draw 2.76 to 3.02 ms on the page side. At 32 rows in the same runs one step read 5.64 to 5.70 ms, so the step the
worker times rises with the rows drawn; why is not measured. The draw here is about twice the 1.26 ms the 512 tank
showed at 256 rows in its single run; that is not explained either.

### Small tanks

`--tank 16` and `--tank 32` (boxes of 32 and 64), same machine, browser and method, one run each on 2026-12-26. The
solver alone: 0.01 ms a step at 16 nodes and 0.05 ms at 32 (`b01`; the 16 node figure is at the limit of the browser's
clock). In the page at one pillar per node under 100 drops a second: 60 steps and 60 frames a second at both, one step
0.07 ms and 0.18 ms. The modules are 14,005 and 10,879 bytes: larger than the product's 9,832, not smaller.
